import * as THREE from 'three';
import { t } from '../../core/i18n.js';
import { toon, basic, sharedGeo } from '../../core/palette.js';
import { seeded, makeCloud } from '../../core/world.js';
import {
  mesh, boxG, cylG, sph, makeGrumbleton, makeShip, makeIsland, makePinkCloud, decalMaterial, drawCanvas, redrawDecal, fitText, WOOD, WOOD_DARK,
} from './props.js';
import { makeGranny, makeWobbles, makeClawdia, makeStatue, makeUnderpants } from './props2.js';
import { makeScarf, makeBigPudding, makeHaha, makeBiscuit, makeBigSpoon, makeJar, makePinkBell, makeCrate } from './props3.js';
import { addMine, mineActor, animateGull, putGullOnHead, GRUM_CSS } from './shared.js';
import { wobble, clawIdle, SELF_ITEMS } from './scene2.js';
import { runDialog } from './dialog.js';
import { tickleDuel, BOASTS } from './duel.js';

// Scene 3 of The Secret of Pudding Island: "The Back". The last one, where the secret comes out.
//
// The ship only sails sideways, so after three days it lands on the back of the very same island, and
// something in there is rumbling. The way in is behind a captain who cannot stop laughing:
//   1. Dry a soggy ship biscuit in the warm wind from two holes in the cliff, and feed it to Captain
//      Gigglebeard: nothing is funny while you chew that. He moves.
//   2. Granny's scarf hangs over the edge. With the whole crew pulling (Clawdia is easy, Wobbles must be
//      talked into it) down comes Granny, and Admiral Custard with his heroic spoon.
//   3. KNOCK with the Admiral's spoon: a cave opens. Inside, a cookie jar is wedged between two white stones.
//      Lever it out, and the cave shuts. Mine tickles the pink bell...
//   4. ...and the island sneezes. It is not an island, it is a pudding, and a grumpy one. Four new comebacks
//      make it laugh; each is something somebody on the beach tells you (or that you can see for yourself).
//
// Rooms: back (the beach), mouth (the cave), voyage (the last picture). 1 and 2 can be done in any order.
// Flags: s3.cured, s3.pulled, s3.open, s3.jar, s3.awake, s3.won, plus small story flags.

const SEA3 = -0.3;
const GRAN_CSS = '#9b7fe0', WOB_CSS = '#ff5d84', CLAW_CSS = '#f0563a', GIG_CSS = '#2f9a90', ISLE_CSS = '#c0703a';
const GIG_X = 0, GIG_SIDE = -2.15; // Gigglebeard: in the way, and out of it
const MINE = ['gull', 'adv.dock.gull.mine'];

export const isS3 = (s) => (s.save.scene || 1) >= 3;

// The Big Pudding's boasts: each comeback is learned from somebody (learn() below).
Object.assign(BOASTS, {
  sneeze: { boast: 'adv.duel.b.sneeze', comeback: 'adv.duel.c.sneeze' },
  nap: { boast: 'adv.duel.b.nap', comeback: 'adv.duel.c.nap' },
  admiral: { boast: 'adv.duel.b.admiral', comeback: 'adv.duel.c.admiral' },
  socks: { boast: 'adv.duel.b.socks', comeback: 'adv.duel.c.socks' },
});
export const ISLE_BOASTS = ['sneeze', 'nap', 'admiral', 'socks'];

/** Pip has heard something that would make a good comeback. */
function learn(s, id) {
  if (s.save.comebacks.includes(id)) return;
  s.save.comebacks.push(id);
  s.persist();
  s.hint('adv.s3.learn', 3);
  s.sfx('star');
}

/** What to do now, in Pip's words (looking at Pip). */
function* doNow(s) {
  const f = (n) => s.flag(`s3.${n}`);
  let k;
  if (f('won')) k = 'done';
  else if (f('awake')) k = 'duel';
  else if (f('jar')) k = 'out';
  else if (f('open')) k = 'jar';
  else if (!f('cured')) k = 'dry';
  else if (f('pulled')) k = 'knock';
  else k = f('tug') ? 'pull' : 'spoon';
  yield s.say('pip', `adv.s3.do.${k}`);
}

const SELF3 = { name: 'adv.dock.pip', look: doNow, useItem: { spoon: 'adv.dock.pip.spoon', gull: SELF_ITEMS.gull } };

const MINE_HS = {
  id: 'mine', name: 'adv.dock.mine', kind: 'person', when: (s) => s.flag('gullOnHead') && !s.room.props.gullAway, priority: 1, walk: null,
  anchor: (s) => s.room.props.gull, box: [0, 0.3, 0, 0.7, 0.6, 0.7],
  look: 'adv.dock.mine.look', talk: [MINE, ['pip', 'adv.dock.mine.talk']],
  useItem: {
    spoon: [MINE, ['pip', 'adv.dock.gull.spoon1'], MINE, ['pip', 'adv.dock.gull.spoon2']],
    biscuit: [MINE, ['pip', 'adv.item.gullBiscuit']], jar: [MINE, ['pip', 'adv.item.gullJar']],
  },
};

const crewActors = (s, P) => ({
  gull: mineActor(s, P),
  wob: { name: 'adv.who.wob', css: WOB_CSS, head: (v) => P.wob.localToWorld(v.set(0, 0.95, 0)) },
  claw: { name: 'adv.who.claw', css: CLAW_CSS, sfx: 'clack', head: (v) => P.claw.localToWorld(v.set(0, 0.95, 0)) },
  granny: { name: 'adv.who.granny', css: GRAN_CSS, head: (v) => P.granny.localToWorld(v.set(0, 1.55, 0)), face: (dir) => s.tween(P.granny, { ry: dir * 0.4 }, 0.2) },
  gig: { name: 'adv.who.gig', css: GIG_CSS, head: (v) => P.gig.localToWorld(v.set(0, 1.85, 0)) },
  grum: { name: 'adv.who.grum', css: GRUM_CSS, head: (v) => P.grum.localToWorld(v.set(0, 1.0, 0)) },
  isle: { name: 'adv.who.isle', css: ISLE_CSS, head: (v) => P.big.localToWorld(v.set(0, 4.35, 0.3)) },
});

// ---------- signs ----------

function board(g, w, h) {
  g.fillStyle = '#e8c48e';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8f5f3a';
  g.lineWidth = 12;
  g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#5a3f2a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
}
function drawBackSign(g, w, h) {
  board(g, w, h);
  fitText(g, t('adv.s3.signText1'), w / 2, h * 0.24, w - 60, 50);
  fitText(g, t('adv.s3.signText2'), w / 2, h * 0.53, w - 50, 78);
  fitText(g, t('adv.s3.signText3'), w / 2, h * 0.81, w - 80, 36);
}
function drawKnock(g, w, h) {
  board(g, w, h);
  fitText(g, t('adv.back.crackText2'), w / 2, h * 0.42, w - 50, 120);
  fitText(g, t('adv.back.crackText1'), w / 2, h * 0.83, w - 60, 24);
}

// ---------- the Big Pudding's face ----------

const SMILE = { y: 2.22, rz: Math.PI * 1.19 }, FROWN = { y: 0.1, rz: Math.PI * 0.19 };

const LID = { grumpy: 0.42, happy: 0.8 }; // how far the eyelids are up

/** Set the face: mood 'asleep' | 'open' (asleep, the cave open) | 'grumpy' | 'happy'. */
function setFace(P, mood) {
  const u = P.big.userData, awake = mood === 'grumpy' || mood === 'happy';
  P.mood = mood;
  for (const e of [...u.eyes, ...u.pupils]) e.visible = awake;
  u.lids.forEach((l) => l.position.set(0, awake ? LID[mood] : 0, awake ? -0.1 : 0));
  u.brows.forEach((b, i) => { b.rotation.z = mood === 'grumpy' ? (i ? 0.32 : -0.32) : mood === 'happy' ? (i ? -0.12 : 0.12) : 0; b.position.y = mood === 'grumpy' ? 0.6 : mood === 'happy' ? 0.92 : 0.66; });
  const m = mood === 'grumpy' ? FROWN : SMILE;
  u.crack.position.y = m.y;
  u.crack.rotation.z = m.rz;
  u.crack.visible = mood !== 'open';
  u.mouth.visible = mood === 'open';
  u.mouth.scale.set(1, 1, 1);
}

/** Breathing, talking, blinking, and looking at whoever is Pip. */
function animateBig(s, dt, P) {
  const u = P.big.userData, tm = s.room.time, talk = s.isTalking('isle'), awake = P.mood === 'grumpy' || P.mood === 'happy';
  if (!s.tweens.some((w) => w.obj === u.body)) {
    const k = talk ? 0.012 : 0.006, sp = talk ? 9 : 1.4;
    u.body.scale.set(1 - Math.sin(tm * sp) * k * 0.6, 1 + Math.sin(tm * sp) * k, 1);
  }
  u.socks.forEach((sk, i) => { sk.rotation.z = Math.sin(tm * 2 + i) * 0.12; });
  if (!awake) {
    const b = Math.sin(tm * 1.4);
    u.nose.scale.setScalar(1 + b * 0.03);
    if (P.mood === 'open' && !s.tweens.some((w) => w.obj === u.mouth)) u.mouth.scale.y = 1 + b * 0.03;
    if ((P.next.warm -= dt) <= 0) {
      P.next.warm = 0.55;
      if (b > 0) for (const x of [-0.24, 0.24]) s.host.puffs.burst(P.big.localToWorld(new THREE.Vector3(x, 2.05, 1.05)), 0xfff4e2, { count: 1, size: 0.2, life: 0.8, speed: 0.7 });
    }
    return;
  }
  // The mouth opens to talk; the line of the crack is the rest of the time
  u.mouth.visible = talk || P.laugh > 0;
  u.crack.visible = !u.mouth.visible;
  if (P.laugh > 0) P.laugh -= dt;
  if (u.mouth.visible) u.mouth.scale.set(0.8, 0.45 + Math.abs(Math.sin(tm * (P.laugh > 0 ? 16 : 10))) * 0.55, 1);
  const at = s.pip.position;
  u.pupils.forEach((p, i) => p.position.set(THREE.MathUtils.clamp((at.x - (i ? 1.35 : -1.35)) * 0.06, -0.2, 0.2), THREE.MathUtils.clamp(-0.12 + at.y * 0.03, -0.12, 0.1), 0.42));
  const base = LID[P.mood], shut = tm % 4.2 < 0.14 || P.laugh > 0;
  u.lids.forEach((l) => { if (!s.tweens.some((w) => w.obj === l)) l.position.y = shut ? 0 : base; });
}

/** Something rumbles deep down: the whole cliff wobbles. */
function rumble(s, P, big = false) {
  const b = P.big?.userData.body;
  if (b) {
    s.tween(b, { sy: big ? 1.05 : 1.025, sx: 0.98 }, 0.18);
    s.tween(b, { sy: big ? 0.95 : 0.98, sx: 1.02 }, 0.22, { delay: 0.18 });
    s.tween(b, { sy: 1, sx: 1 }, 0.4, { delay: 0.4, ease: 'back' });
  }
  s.game.audio.tone(58, big ? 0.9 : 0.6, { type: 'sawtooth', vol: big ? 0.16 : 0.08, slide: 0.7 });
  s.pipChar.squash(big ? 0.75 : 0.9);
}

// ---------- the beach: scripts ----------

function* takeBiscuit(s) {
  if (s.has('biscuit') || s.has('dryBiscuit')) { yield s.say('pip', 'adv.back.crate.more'); return; }
  if (s.flag('s3.cured')) { yield s.say('pip', 'adv.back.crate.look'); return; }
  s.give('biscuit');
  s.sfx('splat');
  yield s.say('pip', 'adv.back.crate.take');
}

/** The soggy biscuit in the warm wind from the "holes in the rock". */
function* dryBiscuit(s) {
  const P = s.room.props, p = s.pip.position;
  s.drop('biscuit');
  const wet = makeBiscuit(), dry = makeBiscuit(true);
  for (const b of [wet, dry]) { b.position.set(p.x + 0.35, 1.0, p.z + 0.1); s.room.group.add(b); }
  dry.visible = false;
  const nose = P.big.localToWorld(new THREE.Vector3(0.1, 1.75, 1.35));
  s.tween(wet, { x: nose.x, y: nose.y, z: nose.z }, 0.5, { ease: 'out' });
  yield s.wait(0.5);
  for (let i = 0; i < 6; i++) s.host.later(i * 0.45, () => { if (s.room?.props === P) { s.host.puffs.burst(nose.clone(), i < 3 ? 0xbfe6ff : 0xfff4e2, { count: 4, size: 0.22, life: 0.6, speed: 1.5 }); s.game.audio.noise?.(0.3, { vol: 0.05, freq: 600, q: 0.7 }); } });
  yield s.say('narr', 'adv.back.dry1');
  wet.visible = false;
  dry.visible = true;
  dry.position.copy(wet.position);
  s.sfx('star');
  s.tween(dry, { rz: Math.PI * 2, s: 1.25 }, 0.5, { ease: 'out' });
  s.tween(dry, { x: p.x, y: 0.8, z: p.z, s: 0.2 }, 0.35, { delay: 0.6, ease: 'in' });
  yield s.wait(0.95);
  s.room.group.remove(wet, dry);
  s.give('dryBiscuit');
  yield s.say('pip', 'adv.back.dry2');
}

/** The driest biscuit in the world: Captain Gigglebeard stops laughing, and moves. */
function* cure(s) {
  const P = s.room.props, g = P.gig;
  if (s.flag('s3.cured')) return;
  s.drop('dryBiscuit');
  yield s.say('pip', 'adv.gig.cure1');
  P.chew = true;
  s.float(t('adv.fx.crunch'), g.position.clone().add(new THREE.Vector3(0, 2.2, 0)));
  s.sfx('snip');
  yield s.say('gig', 'adv.gig.cure2');
  yield s.say('narr', 'adv.gig.cure3');
  P.chew = false;
  s.setFlag('s3.cured');
  yield* s.lines([['gig', 'adv.gig.cure4'], ['gig', 'adv.gig.cure5'], ['pip', 'adv.gig.cure6'], ['gig', 'adv.gig.cure7']]);
  for (let i = 0; i < 4; i++) { // shuffling off in his half barrel
    s.tween(g, { x: GIG_X + (GIG_SIDE - GIG_X) * ((i + 1) / 4), y: 0.25 }, 0.16, { delay: i * 0.34, ease: 'out' });
    s.tween(g, { y: 0 }, 0.14, { delay: i * 0.34 + 0.16, ease: 'in' });
    s.host.later(i * 0.34 + 0.28, () => s.sfx('knock'));
  }
  yield s.wait(1.5);
  g.position.set(GIG_SIDE, 0, g.position.z);
}

function* tugScarf(s) {
  const P = s.room.props;
  if (s.flag('s3.pulled')) { yield s.say('pip', 'adv.back.scarf.pile'); return; }
  s.face('pip', 1);
  if (!s.flag('s3.tug')) {
    s.sfx('creak');
    s.tween(P.scarf, { y: -0.12 }, 0.2, { ease: 'out' });
    s.tween(P.scarf, { y: 0 }, 0.3, { delay: 0.3, ease: 'back' });
    s.pipChar.squash(1.25);
    yield s.say('pip', 'adv.back.scarf.tug1');
    s.sfx('thud');
    yield s.say('narr', 'adv.back.scarf.tug2');
    yield s.say('pip', 'adv.back.scarf.tug3');
    s.setFlag('s3.tug');
    return;
  }
  const c = s.flag('s3.pullClaw'), w = s.flag('s3.pullWob');
  if (!c || !w) { yield s.say('pip', `adv.back.scarf.${!c && !w ? 'need2' : c ? 'needWob' : 'needClaw'}`); return; }
  yield* pullScarf(s);
}

/** HEAVE: down come Granny, a hundred meters of scarf, and Admiral Custard. */
function* pullScarf(s) {
  const P = s.room.props;
  yield s.walk(3.0, 1.75);
  s.face('pip', 1);
  s.tween(P.claw, { x: 4.75, z: 1.6 }, 0.6);
  s.tween(P.wob, { x: 2.0, z: 1.5 }, 0.8);
  yield s.say('pip', 'adv.back.pull1');
  s.float(t('adv.fx.heave'), s.pipHead());
  s.tween(P.scarf, { y: -0.25 }, 0.25, { ease: 'out' });
  yield s.say('claw', 'adv.back.pull2');
  s.tween(P.scarf, { y: -0.5 }, 0.25, { ease: 'out' });
  yield s.say('wob', 'adv.back.pull3');
  s.sfx('whoosh');
  // Over the edge
  s.tween(P.scarf, { y: -5 }, 0.9, { ease: 'in' });
  P.granny.visible = P.statue.visible = true;
  P.granny.position.set(3.0, 6.0, -1.5);
  P.statue.position.set(4.6, 6.4, -2);
  s.tween(P.granny, { x: 3.3, y: 7.6, z: 0 }, 0.4, { ease: 'out' });
  s.tween(P.granny, { x: GRAN_AT[0], y: 0.32, z: GRAN_AT[1] }, 0.6, { delay: 0.4, ease: 'in' });
  s.tween(P.statue, { x: 5.8, y: 7.4, z: 0, rz: -1.2 }, 0.45, { ease: 'out' });
  s.tween(P.statue, { x: STAT_AT[0], y: STAT_AT[1], z: STAT_AT[2], rz: STAT_AT[3] }, 0.65, { delay: 0.45, ease: 'in' });
  yield s.wait(1.0);
  P.scarf.visible = false;
  P.pile.visible = true;
  P.pile.scale.setScalar(0.3);
  s.tween(P.pile, { s: 1 }, 0.3, { ease: 'back' });
  s.sfx('boing');
  yield s.wait(0.12);
  s.sfx('thud');
  s.host.puffs.burst(new THREE.Vector3(STAT_AT[0], 0.3, STAT_AT[2]), 0xf1dcae, { count: 20, size: 0.4, life: 0.8, speed: 3 });
  rumble(s, P, true);
  yield s.say('narr', 'adv.back.pull4');
  s.face('pip', 1);
  yield* s.lines([['granny', 'adv.back.pull5'], ['pip', 'adv.back.pull6'], ['granny', 'adv.back.pull7'], ['narr', 'adv.back.pull8']]);
  P.statue.userData.spoon.visible = false;
  s.give('bigSpoon');
  s.setFlag('s3.pulled');
  yield s.say('pip', 'adv.back.pull9');
  s.tween(P.claw, { x: CLAW_AT[0], z: CLAW_AT[1] }, 0.8);
  s.tween(P.wob, { x: WOB_AT[0], z: WOB_AT[1] }, 1.4);
}

function* crackLook(s) {
  yield s.say('pip', 'adv.back.crack.look');
  s.setFlag('s3.crackSeen');
  yield s.say('pip', s.flag('s3.cured') ? 'adv.back.crack.look2' : 'adv.back.crack.blocked');
}

function* knockHand(s) {
  if (!s.flag('s3.cured')) { yield s.say('pip', 'adv.back.crack.blocked'); return; }
  s.sfx('knock');
  yield s.say('pip', 'adv.back.crack.hand');
  yield s.say('narr', 'adv.back.crack.five');
  yield s.say('pip', 'adv.back.crack.soft');
}

/** KNOCK, KNOCK. */
function* knockSpoon(s) {
  const P = s.room.props;
  if (!s.flag('s3.cured')) { yield s.say('pip', 'adv.back.crack.blocked'); return; }
  const sp = makeBigSpoon(), p = s.pip.position;
  sp.position.set(p.x, 1.7, p.z - 0.1);
  s.room.group.add(sp);
  s.face('pip', 0);
  for (const d of [0.2, 0.65]) {
    s.tween(sp, { rx: -0.9, z: p.z - 0.5 }, 0.12, { delay: d, ease: 'in' });
    s.tween(sp, { rx: 0.2, z: p.z - 0.1 }, 0.2, { delay: d + 0.13 });
    s.host.later(d + 0.12, () => { s.sfx('thud'); s.sfx('knock'); rumble(s, P); });
  }
  yield s.say('pip', 'adv.back.open1');
  s.room.group.remove(sp);
  s.setFlag('s3.open');
  setFace(P, 'open');
  const m = P.big.userData.mouth;
  m.scale.set(0.9, 0.05, 1);
  s.tween(m, { sy: 1.15, sx: 1 }, 1.3, { ease: 'out' });
  P.knock.visible = false;
  s.sfx('creak');
  s.game.audio.tone(90, 1.4, { type: 'sine', vol: 0.2, slide: 1.6 });
  yield s.say('narr', 'adv.back.open2');
  s.face('pip', 0);
  yield* s.lines([['pip', 'adv.back.open3'], ['wob', 'adv.back.open4'], ['pip', 'adv.back.open5']]);
}

function* enterCave(s) {
  yield s.goRoom('mouth', 'door');
  if (s.flag('cave.seen')) return;
  s.setFlag('cave.seen');
  yield s.walk(-3.2, 0.7);
  yield s.say('pip', 'adv.cave.in1');
  rumble(s, s.room.props, true);
  yield s.say('narr', 'adv.cave.in2');
}

function* townLook(s) {
  s.face('pip', 0);
  if (s.save.comebacks.includes('socks')) { yield s.say('pip', 'adv.back.town.look2'); return; }
  yield s.say('pip', 'adv.back.town.look');
  learn(s, 'socks');
}

// ---------- the people on the beach ----------

const GIG_TREE = {
  id: 'gig', start: (s) => (s.flag('s3.cured') ? 'serious' : 'main'),
  nodes: {
    main: {
      intro: (s) => {
        if (s.flag('gig.met')) return [['gig', 'adv.gig.again']];
        s.setFlag('gig.met');
        return [['gig', 'adv.gig.hello1'], ['pip', 'adv.gig.hello2'], ['gig', 'adv.gig.hello3']];
      },
      options: [
        { id: 'what', text: 'adv.gig.o.what', lines: [['gig', 'adv.gig.what1'], ['pip', 'adv.gig.what2'], ['gig', 'adv.gig.what3']] },
        { id: 'stop', text: 'adv.gig.o.stop', lines: [['gig', 'adv.gig.stop1'], ['pip', 'adv.gig.stop2'], ['gig', 'adv.gig.stop3']] },
        { id: 'move', text: 'adv.gig.o.move', lines: [['gig', 'adv.gig.move']] },
        { id: 'joke', text: 'adv.gig.o.joke', lines: [['gig', 'adv.gig.joke1'], ['pip', 'adv.gig.joke2'], (s) => { s.sfx('bigGiggle'); }, ['gig', 'adv.gig.joke3']] },
        { id: 'bye', text: 'adv.dock.o.bye', end: true, lines: [['gig', 'adv.gig.bye']] },
      ],
    },
    serious: {
      intro: [['gig', 'adv.gig.hi']],
      options: [
        { id: 'secret', text: 'adv.gig.o.secret', when: (s) => !s.flag('s3.awake'), lines: [['gig', 'adv.gig.secret1'], ['pip', 'adv.gig.secret2'], ['gig', 'adv.gig.secret3']] },
        { id: 'sneeze', text: 'adv.gig.o.sneeze', lines: [['gig', 'adv.gig.sneeze1'], ['pip', 'adv.gig.sneeze2'], ['gig', 'adv.gig.sneeze3'], (s) => learn(s, 'sneeze')] },
        { id: 'crew', text: 'adv.gig.o.crew', lines: [['gig', 'adv.gig.crew1'], ['gig', 'adv.gig.crew2']] },
        { id: 'byeS', text: 'adv.dock.o.bye', end: true, lines: [['gig', 'adv.gig.byeSer']] },
      ],
    },
  },
};

const canPull = (s, who) => s.flag('s3.tug') && !s.flag('s3.pulled') && !s.flag(who);

const CLAW3_TREE = {
  id: 'claw3', start: 'main',
  nodes: { main: {
    intro: (s) => [['claw', s.flag('s3.awake') ? 'adv.s3claw.awake' : 'adv.s3claw.hi']],
    options: [
      { id: 'pull', text: 'adv.s3claw.o.pull', when: (s) => canPull(s, 's3.pullClaw'), lines: [['claw', 'adv.s3claw.pull1'], ['claw', 'adv.s3claw.pull2'], (s) => { s.setFlag('s3.pullClaw'); }] },
      { id: 'where', text: 'adv.s3claw.o.where', lines: [['claw', 'adv.s3claw.where1'], ['claw', 'adv.s3claw.where2']] },
      { id: 'face', text: 'adv.s3claw.o.face', when: (s) => !s.flag('s3.awake'), lines: [['claw', 'adv.s3claw.face']] },
      { id: 'bye', text: 'adv.dock.o.bye', end: true, lines: [['claw', 'adv.s3claw.bye']] },
    ],
  } },
};

const WOB3_TREE = {
  id: 'wob3', start: 'main',
  nodes: {
    main: {
      intro: (s) => [['wob', s.flag('s3.awake') ? 'adv.s3wob.awake' : s.flag('s3.pullWob') && !s.flag('s3.pulled') ? 'adv.s3wob.ready' : 'adv.s3wob.hi']],
      options: [
        { id: 'pull', text: 'adv.s3wob.o.pull', when: (s) => canPull(s, 's3.pullWob'), lines: [['wob', 'adv.s3wob.pull1']], next: 'why' },
        { id: 'rumble', text: 'adv.s3wob.o.rumble', when: (s) => !s.flag('s3.awake'), lines: [['wob', 'adv.s3wob.rumble1']] },
        { id: 'sleep', text: 'adv.s3wob.o.sleep', when: (s) => s.flag('s3.crackSeen') || s.flag('s3.awake'), lines: [['wob', 'adv.s3wob.sleep1'], ['wob', 'adv.s3wob.sleep2'], (s) => learn(s, 'nap')] },
        { id: 'bye', text: 'adv.dock.o.bye', end: true, lines: [['wob', 'adv.s3wob.bye']] },
      ],
    },
    why: { options: [
      { id: 'hat', text: 'adv.s3wob.o.hat', lines: [['wob', 'adv.s3wob.hat']] },
      { id: 'eat', text: 'adv.s3wob.o.eat', lines: [['wob', 'adv.s3wob.eat1'], ['pip', 'adv.s3wob.eat2']] },
      { id: 'friend', text: 'adv.s3wob.o.friend', lines: [['wob', 'adv.s3wob.friend1'], ['wob', 'adv.s3wob.friend2'], (s) => { s.setFlag('s3.pullWob'); }], end: true },
    ] },
  },
};

const GRAN3_TREE = {
  id: 'gran3', start: 'main',
  nodes: { main: {
    intro: (s) => [['granny', s.flag('s3.won') ? 'adv.s3gran.after' : 'adv.s3gran.hi']],
    options: [
      { id: 'admiral', text: 'adv.s3gran.o.admiral', lines: [['granny', 'adv.s3gran.admiral1'], ['pip', 'adv.s3gran.admiral2'], ['granny', 'adv.s3gran.admiral3'], (s) => learn(s, 'admiral')] },
      { id: 'rumble', text: 'adv.s3gran.o.rumble', when: (s) => !s.flag('s3.awake'), lines: [['granny', 'adv.s3gran.rumble1'], ['pip', 'adv.s3gran.rumble2'], ['granny', 'adv.s3gran.rumble3']] },
      { id: 'cookies', text: 'adv.s3gran.o.cookies', when: (s) => s.has('jar'), lines: [['granny', 'adv.s3gran.cookies1'], ['pip', 'adv.s3gran.cookies2']] },
      { id: 'bye', text: 'adv.dock.o.bye', end: true, lines: [['granny', 'adv.s3gran.bye']] },
    ],
  } },
};

const ISLE_TREE = {
  id: 'isle', start: (s) => (s.flag('s3.won') ? 'after' : 'main'),
  nodes: {
    main: { intro: [['isle', 'adv.isle.hi']], options: [
      { id: 'duel', text: 'adv.isle.o.duel', end: true, run: isleDuel },
      { id: 'wait', text: 'adv.isle.o.wait', end: true, lines: [['isle', 'adv.isle.wait']] },
    ] },
    after: { intro: [['isle', 'adv.isle.after']], options: [
      { id: 'onward', text: 'adv.isle.o.onward', end: true, lines: [['isle', 'adv.isle.onward']], run: setSail },
      { id: 'again', text: 'adv.isle.o.again', end: true, run: isleDuel },
      { id: 'bye', text: 'adv.dock.o.bye', end: true, silent: true },
    ] },
  },
};

// ---------- the last duel ----------

function laugh(s, P, n) {
  P.laugh = 0.5 + n * 0.35;
  s.sfx(n >= 3 ? 'bigGiggle' : 'giggle');
  s.float(t(n >= 3 ? 'adv.fx.haha' : 'adv.fx.hee'), P.big.localToWorld(new THREE.Vector3(1.8, 3.6, 1)));
  const b = P.big.userData.body, k = 0.02 + n * 0.015;
  for (let i = 0; i < 2 + n; i++) {
    s.tween(b, { sy: 1 + k, sx: 1 - k }, 0.09, { delay: i * 0.2 });
    s.tween(b, { sy: 1 - k, sx: 1 + k }, 0.1, { delay: i * 0.2 + 0.1 });
  }
  s.tween(b, { sy: 1, sx: 1 }, 0.2, { delay: (2 + n) * 0.2 });
  // Everybody on the beach hops along
  if (n >= 2) for (const o of [P.wob, P.claw, P.gig, P.granny]) { const y = o.position.y; s.tween(o, { y: y + 0.12 * n }, 0.15, { ease: 'out', delay: 0.1 }); s.tween(o, { y }, 0.18, { ease: 'in', delay: 0.25 }); }
  s.pipChar.squash(1 + n * 0.12);
}

/** Who whispers a hint after a miss, when the comeback isn't known yet. */
const WHISPER = { sneeze: 'wob', nap: 'gig', admiral: 'granny', socks: 'claw' };

function* isleDuel(s) {
  const P = s.room.props, told = new Set();
  const again = s.flag('s3.won');
  yield s.walk(1.3, 2.1);
  s.face('pip', 0);
  s.game.audio.playMusic('party');
  const won = yield* tickleDuel(s, {
    opponent: 'isle', boasts: ISLE_BOASTS, pool: ISLE_BOASTS, wrong: ['duck', 'rubber', 'snack'],
    canLose: true, loseAt: 3, smug: 'adv.isle.smug',
    retorts: { duck: 'adv.isle.r.duck', rubber: 'adv.isle.r.rubber', snack: 'adv.isle.r.snack' },
    intro: again ? null : [['isle', 'adv.isle.d1'], ['pip', 'adv.isle.d2'], ['isle', 'adv.isle.d3']],
    onHit: function* hit(s2, n) { laugh(s2, P, n); yield s2.say('isle', `adv.isle.hit.${n}`); },
    onMiss: function* miss(s2, n, id, known) {
      const drop = mesh(sph(0.16, 10, 8), toon(0x9a5a2a), s2.pip.position.x, 6.5, s2.pip.position.z);
      s2.room.group.add(drop);
      s2.tween(drop, { y: 1.3 }, 0.35, { ease: 'in' });
      yield s2.wait(0.35);
      s2.room.group.remove(drop);
      s2.sfx('splat');
      s2.sfx('tickle');
      s2.pipChar.squash(0.6);
      s2.float(t('adv.fx.heehee'), s2.pipHead());
      if (!told.has('drop')) { told.add('drop'); yield s2.say('narr', 'adv.isle.drop'); }
      yield s2.say('pip', `adv.duel.pipGiggle.${Math.min(3, n)}`);
      if (n < 3 && !told.has(id)) { told.add(id); yield s2.say(known ? 'granny' : WHISPER[id], `adv.isle.miss.${known ? 'none' : id}`); }
    },
  });
  s.game.audio.playMusic('adventure');
  if (!won) { yield* s.lines([['isle', 'adv.isle.lost1'], ['pip', 'adv.isle.lost2'], ['isle', 'adv.isle.lost3']]); return; }
  if (again) return;
  yield* ending(s);
}

// ---------- waking up, and the ending ----------

const EVERYBODY = (P) => [P.wob, P.claw, P.gig, P.granny];

/** AAAACHOOO: out of the cave (which was a mouth), and the cliff opens its eyes. */
function* wakeUp(s) {
  const P = s.room.props, u = P.big.userData;
  s.pip.position.set(0, 0.7, 0.7);
  s.pip.rotation.z = 0;
  s.sfx('whoosh');
  s.game.audio.tone(200, 0.7, { type: 'sawtooth', vol: 0.18, slide: 0.3 });
  s.tween(u.mouth, { sy: 1.5, sx: 1.2 }, 0.12, { ease: 'out' });
  s.tween(u.mouth, { sy: 0.05, sx: 0.8 }, 0.4, { delay: 0.6 });
  s.host.puffs.burst(new THREE.Vector3(0, 1, 1.6), 0xffffff, { count: 40, size: 0.5, life: 0.9, speed: 6 });
  s.tween(s.pip, { x: 0.8, y: 2.6, z: 1.8, rz: -3 }, 0.45, { ease: 'out' });
  s.tween(s.pip, { x: 1.6, y: 0, z: 2.2, rz: -Math.PI * 2 }, 0.4, { delay: 0.45, ease: 'in' });
  yield s.wait(0.9);
  s.pip.rotation.z = 0;
  s.pipChar.squash(0.45);
  s.sfx('thud');
  yield s.say('narr', 'adv.isle.choo');
  setFace(P, 'grumpy');
  for (const l of u.lids) { l.position.y = 0; s.tween(l, { y: LID.grumpy }, 1.2, { ease: 'inOut' }); }
  s.face('pip', 0);
  rumble(s, P, true);
  for (const o of EVERYBODY(P)) { s.tween(o, { y: 0.4 }, 0.15, { ease: 'out' }); s.tween(o, { y: o === P.granny ? 0.32 : 0 }, 0.2, { delay: 0.15, ease: 'in' }); }
  yield* s.lines([
    ['isle', 'adv.isle.w1'], ['pip', 'adv.isle.w2'], ['claw', 'adv.isle.w3'], ['wob', 'adv.isle.w4'], ['pip', 'adv.isle.w5'],
    ['gig', 'adv.isle.w6'], ['granny', 'adv.isle.w7'], ['isle', 'adv.isle.w8'], ['isle', 'adv.isle.w9'], ['pip', 'adv.isle.w10'],
    ['isle', 'adv.isle.w11'], ['granny', 'adv.isle.w12'], ['claw', 'adv.isle.w13'], ['pip', 'adv.isle.w14'],
  ]);
  s.hint('adv.isle.goal', 12);
}

function* ending(s) {
  const P = s.room.props;
  s.setFlag('s3.won');
  setFace(P, 'happy');
  s.host.confetti.burst(new THREE.Vector3(0, 5, 1.5), 0, { count: 60, speed: 6, up: 4, life: 2, gravity: -5, size: 0.16 });
  yield s.say('isle', 'adv.end3.1');
  P.grum.visible = true;
  P.grum.position.x = 9;
  s.tween(P.grum, { x: GRUM_AT[0] }, 1.6, { ease: 'out' });
  yield s.wait(1.0);
  s.sfx('splash');
  s.face('pip', 1);
  yield* s.lines([['grum', 'adv.end3.g1'], ['granny', 'adv.end3.n1'], ['pip', 'adv.end3.p1']]);
  const jar = makeJar(), p = s.pip.position;
  jar.position.set(p.x + 0.5, 1.6, p.z + 0.1);
  s.room.group.add(jar);
  s.tween(jar, { rz: 0.1, s: 1.15 }, 0.2, { ease: 'back' });
  yield* s.lines([['grum', 'adv.end3.g2'], ['granny', 'adv.end3.n2'], ['grum', 'adv.end3.g3'], ['isle', 'adv.end3.i1']]);
  s.tween(jar, { s: 0.1 }, 0.3);
  s.host.later(0.35, () => s.room?.group.remove(jar));
  s.drop('jar');
  s.face('pip', 0);
  rumble(s, P);
  yield* s.lines([['isle', 'adv.end3.i2'], ['pip', 'adv.end3.p2'], ['isle', 'adv.end3.i3'], ['isle', 'adv.end3.i4']]);
  s.face('pip', 1);
  yield s.say('pip', 'adv.end3.p3');
  s.face('pip', 0);
  yield* s.lines([['isle', 'adv.end3.i5'], ['pip', 'adv.end3.p4'], ['isle', 'adv.end3.i6'], ['claw', 'adv.end3.c1']]);
  s.pipChar.squash(1.4);
  yield s.say('pip', 'adv.end3.p5');
  yield* setSail(s);
}

/** The last picture: the whole of Pudding Island at sea, sideways. */
function* setSail(s) {
  yield s.goRoom('voyage', 'start');
  // (a save from here on is back on the beach, where "Onward!" plays this again)
  s.save.room = 'back';
  s.save.pos = null;
  s.writeSave();
  s.game.audio.playMusic('party');
  const from = s.time;
  yield s.wait(0.6);
  yield* s.lines([['narr', 'adv.end3.go'], ['pip', 'adv.end3.log'], ['gull', 'adv.dock.gull.ours'], ['pip', 'adv.end3.mine']]);
  const left = 9 - (s.time - from);
  if (left > 0) yield s.wait(left);
  s.game.audio.playMusic('adventure');
  yield s.toBeContinued();
}

// ---------- the beach ----------

const WOB_AT = [-3.6, 1.0], CLAW_AT = [5.9, 1.0], GRAN_AT = [3.7, 0.85], STAT_AT = [5.0, 0.55, -1.1, -1.45], GRUM_AT = [6.4, 3.5];
const FRONT = 1.6; // how near the cliff Pip can stand

function seaAndSky(g, P, rand, { seaY, sea = 0x4f9be0, pink = false } = {}) {
  const water = mesh(sharedGeo('adv-sea', () => new THREE.PlaneGeometry(240, 140)), toon(sea), 0, seaY, -50, false);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  g.add(water);
  P.glints = [];
  for (let i = 0; i < 40; i++) {
    const gl = mesh(boxG(1, 0.02, 0.12), basic(i % 3 ? 0xd8f1ff : 0xffffff), 0, seaY + 0.01, 0, false);
    gl.userData = { x: rand() * 50, z: -40 + rand() * 46, sp: 0.2 + rand() * 0.4, w: 0.5 + rand() * 1.4 };
    g.add(gl);
    P.glints.push(gl);
  }
  P.clouds = [];
  for (const [x, y, z, sc] of [[-20, 12, -50, 2.2], [-6, 15, -60, 2.8], [18, 12, -46, 2], [30, 9, -55, 1.6]]) {
    const c = pink ? makePinkCloud(rand, sc) : makeCloud(rand, sc);
    c.position.set(x, y, z);
    g.add(c);
    P.clouds.push(c);
  }
}
function moveSea(s, dt, P, seaY, speed = 1) {
  const tm = s.room.time;
  for (const gl of P.glints) {
    const u = gl.userData;
    gl.position.set((((u.x - tm * u.sp * speed) % 50) + 50) % 50 - 25, seaY + 0.01, u.z);
    gl.scale.x = u.w * (0.7 + 0.3 * Math.sin(tm * 2 + u.x));
  }
  for (const c of P.clouds) { c.position.x -= dt * 0.12 * speed; if (c.position.x < -45) c.position.x += 90; }
}

function shipWithPants() {
  const ship = makeShip();
  for (const o of ship.userData.sailParts) o.visible = false;
  const pants = makeUnderpants();
  pants.position.set(0.4, 4.55, 0.25);
  pants.scale.setScalar(1.55);
  ship.add(pants);
  ship.userData.pants = pants;
  return ship;
}

const back = {
  name: 'adv.room.back',
  sky: ['#6fc3ee', '#fff0d0'],
  camera: { viewW: 17, viewH: 9.7, lookY: 2.8, pitch: 0.13, fov: 30 },
  entries: {
    start: { x: -2.6, z: 2.0, face: 1 },
    intro: { x: -5.4, z: 2.0, face: 1 },
    cave: { x: 0.2, z: 1.8, face: 1 },
    sneezed: { x: 0, z: 1.7, face: 1 },
  },
  walk: [[-6.4, FRONT, 6.6, 2.55]],

  lights(s, L) {
    if (!L) return;
    L.hemi.color.set(0xfff6e8);
    L.hemi.groundColor.set(0xa89a90);
    L.hemi.intensity = 1.5;
    L.sun.color.set(0xfff1d6);
    L.sun.intensity = 1.85;
  },

  build(s, g) {
    const P = { next: {} };
    const rand = seeded(57);
    seaAndSky(g, P, rand, { seaY: SEA3 });
    for (const [x, z, w, h, c] of [[-30, -70, 9, 3.2, 0x8fbfa8], [34, -76, 8, 3, 0x7fae9a]]) {
      const isl = makeIsland(c, w, h);
      isl.position.set(x, SEA3, z);
      g.add(isl);
    }
    // The beach: a wide tongue of sand, wetter at the edge
    for (const [r, y, c] of [[1.06, -0.24, 0xd9bd85], [1, -0.1, 0xf4e0b0]]) {
      const sand = mesh(cylG(1, 1, 0.2, 48), toon(c), 0, y, -2.2, false);
      sand.scale.set(9.6 * r, 1, 5.7 * r);
      sand.receiveShadow = true;
      g.add(sand);
    }
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI, q = 0.4 + rand() * 0.55;
      const st = mesh(sph(0.05 + rand() * 0.07, 6, 5), toon([0xe3c98f, 0xffd0c0, 0xffffff, 0xcdb27c][i % 4]), Math.cos(a) * 9.2 * q, 0.02, -2.2 + Math.sin(a) * 5.4 * q, false);
      st.scale.y = 0.5;
      g.add(st);
    }
    // The cliff that is not a cliff
    P.big = makeBigPudding();
    g.add(P.big);
    P.laugh = 0;
    setFace(P, s.sneezing ? 'open' : s.flag('s3.won') ? 'happy' : s.flag('s3.awake') ? 'grumpy' : s.flag('s3.open') ? 'open' : 'asleep');
    P.knock = new THREE.Mesh(sharedGeo('adv-knock', () => new THREE.PlaneGeometry(1.15, 0.68)), decalMaterial(drawCanvas(420, 248, drawKnock)));
    P.knock.position.set(1.75, 1.55, 0.62);
    P.knock.rotation.set(-0.05, 0.3, -0.06);
    P.knock.visible = !s.flag('s3.open');
    g.add(P.knock);

    // The ship, run aground sideways
    P.ship = shipWithPants();
    P.ship.position.set(-9.4, 0.05, -5.2);
    P.ship.rotation.set(0, 0.35, 0.05);
    g.add(P.ship);
    // The sign
    g.add(mesh(cylG(0.06, 0.08, 1.5, 8), toon(WOOD_DARK), -6.35, 0.75, 1.0));
    g.add(mesh(boxG(1.75, 1.05, 0.08), toon(WOOD), -6.35, 1.55, 1.03));
    P.sign = new THREE.Mesh(sharedGeo('adv-backSign', () => new THREE.PlaneGeometry(1.68, 0.98)), decalMaterial(drawCanvas(512, 300, drawBackSign)));
    P.sign.position.set(-6.35, 1.55, 1.08);
    g.add(P.sign);
    // The crate that followed them
    P.crate = makeCrate();
    P.crate.position.set(-4.95, 0, 0.75);
    P.crate.rotation.y = 0.25;
    g.add(P.crate);
    // Granny's scarf, over the edge
    const pulled = s.flag('s3.pulled');
    P.scarf = makeScarf([[2.7, 5.35, -1.6], [3.15, 5.1, -0.75], [3.5, 3.0, -0.1], [3.7, 1.2, 0.35], [3.85, 0.45, 0.75]]);
    P.scarf.visible = !pulled;
    g.add(P.scarf);
    P.pile = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const a = i * 0.8, r = 0.95 - i * 0.026;
      const b = mesh(sph(0.24, 8, 6), toon([0x7bd389, 0xffd84a, 0xff6fae][Math.floor(i / 2) % 3]), Math.cos(a) * r, 0.08 + i * 0.008, Math.sin(a) * r * 0.55, false);
      b.scale.set(1.3, 0.5, 0.8);
      b.rotation.y = -a;
      P.pile.add(b);
    }
    P.pile.position.set(GRAN_AT[0], 0, GRAN_AT[1]);
    P.pile.visible = !!pulled;
    g.add(P.pile);

    // People
    P.gig = makeHaha();
    P.gig.position.set(s.flag('s3.cured') ? GIG_SIDE : GIG_X, 0, 1.05);
    g.add(P.gig);
    P.wob = makeWobbles();
    P.wob.position.set(WOB_AT[0], 0, WOB_AT[1]);
    g.add(P.wob);
    P.claw = makeClawdia();
    P.claw.position.set(CLAW_AT[0], 0, CLAW_AT[1]);
    P.claw.rotation.y = -0.4;
    P.claw.userData.hat.visible = true;
    g.add(P.claw);
    P.granny = makeGranny();
    P.granny.position.set(GRAN_AT[0], 0.32, GRAN_AT[1]);
    P.granny.visible = !!pulled;
    g.add(P.granny);
    P.statue = makeStatue();
    P.statue.position.set(STAT_AT[0], STAT_AT[1], STAT_AT[2]);
    P.statue.rotation.z = STAT_AT[3];
    P.statue.scale.setScalar(0.85);
    P.statue.visible = !!pulled;
    P.statue.userData.spoon.visible = !pulled;
    g.add(P.statue);
    P.grum = makeGrumbleton();
    P.grum.position.set(GRUM_AT[0], SEA3 - 0.5, GRUM_AT[1]);
    P.grum.rotation.set(0, -0.3, 0.5);
    P.grum.visible = !!s.flag('s3.won');
    g.add(P.grum);

    addMine(s, P);
    Object.assign(P.next, { warm: 0.5, rumble: 6, ha: 2, grum: 3 });
    return P;
  },

  relabel(s, P) {
    redrawDecal(P.sign.material, drawBackSign);
    redrawDecal(P.knock.material, drawKnock);
  },

  actors: (s, P) => ({ ...crewActors(s, P), sign: { name: '', kind: 'note', css: '#c9a25a', head: (v) => v.set(-6.0, 2.3, 1.05) } }),

  self: SELF3,

  hotspots: [
    MINE_HS,
    {
      id: 'sign', name: 'adv.back.sign', kind: 'object', box: [-6.35, 1.5, 1.05, 1.8, 1.1, 0.3], walk: [-5.7, 1.7], face: -1,
      look: [['sign', 'adv.s3.intro7']], use: 'adv.back.sign.use',
    },
    {
      id: 'crate', name: 'adv.back.crate', kind: 'item', box: [-4.9, 0.45, 0.75, 1.6, 1.0, 1.0], walk: [-4.6, 1.75], face: -1,
      look: 'adv.back.crate.look', take: takeBiscuit, use: takeBiscuit,
      useItem: { spoon: 'adv.back.crate.spoon', biscuit: 'adv.back.crate.more', dryBiscuit: 'adv.back.crate.more' },
    },
    {
      id: 'gig', name: 'adv.who.gig', kind: 'person', anchor: (s) => s.room.props.gig, box: [0, 0.85, 0, 1.3, 1.7, 1.1],
      walk: (s) => [s.room.props.gig.position.x + 1.15, 1.8], face: -1,
      look: (s) => (s.flag('s3.cured') ? 'adv.gig.lookCured' : 'adv.gig.look'),
      talk: (s) => (s.flag('s3.won') ? [['gig', 'adv.gig.after']] : runDialog(s, GIG_TREE)), take: 'adv.gig.take',
      useItem: {
        dryBiscuit: cure,
        biscuit: [['gig', 'adv.gig.soggy1'], ['gig', 'adv.gig.soggy2']],
        spoon: (s) => [['gig', s.flag('s3.cured') ? 'adv.gig.spoonSer' : 'adv.gig.spoon']],
        gull: [MINE, ['gig', 'adv.gig.gull']],
        bigSpoon: (s) => [['gig', s.flag('s3.cured') ? 'adv.gig.big' : 'adv.gig.spoon']],
        jar: [['gig', 'adv.gig.jar']],
      },
    },
    {
      id: 'wob', name: 'adv.who.wob', kind: 'person', anchor: (s) => s.room.props.wob, box: [0, 0.45, 0, 0.9, 0.95, 0.8], walk: [WOB_AT[0] + 0.95, 1.7], face: -1,
      look: 'adv.s3wob.look', talk: (s) => runDialog(s, WOB3_TREE), take: [['wob', 'adv.deck.wob.take']],
      useItem: { spoon: [['wob', 'adv.wob.spoon']], bigSpoon: [['wob', 'adv.wob.spoon']], gull: [MINE, ['wob', 'adv.wob.gull']] },
    },
    {
      id: 'claw', name: 'adv.who.claw', kind: 'person', anchor: (s) => s.room.props.claw, box: [0, 0.45, 0, 1.1, 0.95, 0.8], walk: [CLAW_AT[0] - 0.95, 1.7], face: 1,
      look: 'adv.s3claw.look', talk: (s) => runDialog(s, CLAW3_TREE), take: [['claw', 'adv.deck.claw.take']],
      useItem: { spoon: [['claw', 'adv.claw.spoon']], gull: [MINE, ['claw', 'adv.claw.gull']] },
    },
    {
      id: 'granny', name: 'adv.who.granny', kind: 'person', when: (s) => s.flag('s3.pulled'), anchor: (s) => s.room.props.granny, box: [0, 0.9, 0, 1.3, 1.7, 1.0],
      walk: [GRAN_AT[0] - 1.05, 1.75], face: 1,
      look: 'adv.s3gran.look', talk: (s) => { s.face('granny', -1); return runDialog(s, GRAN3_TREE); }, take: 'adv.gran.take',
      useItem: { spoon: [['granny', 'adv.gran.spoon']], gull: [MINE, ['granny', 'adv.gran.gull']], bigSpoon: [['granny', 'adv.s3gran.big']], jar: [['granny', 'adv.s3gran.jar']] },
    },
    {
      id: 'grum', name: 'adv.dock.grum', kind: 'person', when: (s) => s.flag('s3.won'), anchor: (s) => s.room.props.grum, box: [0, 0.5, 0, 1.3, 1.2, 1.0],
      walk: [GRUM_AT[0] - 0.4, 2.5], face: 0, look: 'adv.deck.grum.look', talk: [['grum', 'adv.s3.grumAfter']], take: 'adv.dock.grum.take',
    },
    {
      id: 'scarf', name: 'adv.back.scarf', kind: 'object', box: [3.6, 2.3, 0.2, 1.0, 4.6, 1.0], when: (s) => !s.flag('s3.pulled'), walk: [3.0, 1.75], face: 1, priority: 1,
      look: 'adv.back.scarf.look', use: tugScarf, take: tugScarf,
      useItem: { spoon: 'adv.back.scarf.spoon', gull: [MINE, ['pip', 'adv.back.scarf.gull']] },
    },
    {
      id: 'crack', name: 'adv.back.crack', kind: 'object', box: [0.6, 1.35, 0.7, 3.6, 0.95, 0.4], when: (s) => !s.flag('s3.open'), walk: (s) => (s.flag('s3.cured') ? [0, 1.65] : [1.3, 1.7]), face: 0,
      look: crackLook, use: knockHand, take: knockHand,
      useItem: { spoon: 'adv.back.crack.spoon', bigSpoon: knockSpoon },
    },
    {
      id: 'cave', name: 'adv.back.cave', kind: 'exit', box: [0, 0.8, 0.6, 2.6, 1.6, 0.6], when: (s) => s.flag('s3.open') && !s.flag('s3.awake'), walk: [0, 1.65], face: 0,
      look: 'adv.back.cave.look', go: enterCave,
    },
    {
      id: 'nose', name: 'adv.back.nose', kind: 'object', box: [0, 2.25, 0.8, 1.3, 0.85, 0.7], when: (s) => !s.flag('s3.awake'), priority: 1, walk: [0.95, 1.7], face: -1,
      look: 'adv.back.nose.look', use: 'adv.back.nose.use',
      useItem: {
        biscuit: dryBiscuit, dryBiscuit: 'adv.back.dryAgain', spoon: 'adv.back.nose.spoon', bigSpoon: 'adv.back.nose.big',
        gull: [MINE, ['pip', 'adv.back.nose.gull']],
      },
    },
    {
      id: 'eyes', name: 'adv.back.eyes', kind: 'object', box: [0, 3.35, 0.3, 4.2, 1.35, 0.8], when: (s) => !s.flag('s3.awake'), walk: [0.95, 1.7], face: 0,
      look: 'adv.back.eyes.look', use: 'adv.back.eyes.use',
    },
    {
      id: 'cheeks', name: 'adv.back.cheeks', kind: 'object', box: [-2.35, 2.05, -0.2, 0.95, 0.7, 0.5], when: (s) => !s.flag('s3.awake'), walk: [-1.2, 1.9], face: -1,
      look: 'adv.back.cheeks.look',
    },
    {
      id: 'isle', name: 'adv.who.isle', kind: 'person', box: [0, 2.4, 0, 7.2, 4.4, 1.0], when: (s) => s.flag('s3.awake'), priority: -1, walk: [1.3, 2.1], face: 0,
      look: (s) => (s.flag('s3.won') ? 'adv.isle.lookHappy' : 'adv.isle.look'), talk: (s) => runDialog(s, ISLE_TREE), take: 'adv.isle.take',
      useItem: { spoon: [['isle', 'adv.isle.spoon']], jar: [['isle', 'adv.isle.jar']], gull: [MINE, ['isle', 'adv.isle.gull']] },
    },
    {
      id: 'town', name: 'adv.back.town', kind: 'object', box: [0, 6.0, -2.6, 6.4, 1.5, 1.4], walk: null, face: 0,
      look: townLook, use: 'adv.back.town.use', useItem: { gull: [MINE, ['pip', 'adv.back.town.gull']] },
    },
    {
      id: 'cliff', name: 'adv.back.cliff', kind: 'object', box: [0, 2.6, -1, 8.4, 5.2, 1.0], when: (s) => !s.flag('s3.awake'), priority: -1, walk: (s) => s.clampWalk(s.pip.position.x, FRONT), face: 0,
      look: 'adv.back.cliff.look', use: 'adv.back.cliff.use',
      useItem: { spoon: (s) => { rumble(s, s.room.props); return 'adv.back.cliff.spoon'; } },
    },
    {
      id: 'ship', name: 'adv.back.ship', kind: 'object', box: [-9.0, 2.2, -5.2, 6.5, 5.2, 2.4], priority: -1, walk: [-6.3, 1.7], face: -1,
      look: 'adv.back.ship.look', use: 'adv.back.ship.use',
    },
    {
      id: 'sea', name: 'adv.back.sea', kind: 'object', box: [0, SEA3 - 0.2, 5.2, 30, 0.6, 3], priority: -2, walk: (s) => s.clampWalk(s.pip.position.x, 2.55), face: 0,
      look: 'adv.back.sea.look', use: 'adv.back.sea.use',
    },
  ],

  update(s, dt, P) {
    const tm = s.room.time;
    moveSea(s, dt, P, SEA3, 0.6);
    animateBig(s, dt, P);
    P.ship.position.y = 0.05 + Math.sin(tm * 0.9) * 0.05;
    // The island rumbles until its toothache is gone
    if (!s.flag('s3.awake') && s.mode === 'play' && (P.next.rumble -= dt) <= 0) {
      P.next.rumble = 11 + Math.random() * 7;
      rumble(s, P);
      s.float(t('adv.fx.rumble'), new THREE.Vector3(1.4, 2.7, 1.2));
    }
    // Captain Gigglebeard shakes with laughter, chews, or stands there being serious
    const u = P.gig.userData, cured = s.flag('s3.cured'), talk = s.isTalking('gig');
    u.inner.position.y = 0.3 + (cured || P.chew ? 0 : Math.abs(Math.sin(tm * 8)) * 0.07);
    u.inner.rotation.z = cured || P.chew ? 0 : Math.sin(tm * 8) * 0.07;
    u.mouth.scale.y = P.chew ? 0.25 + Math.abs(Math.sin(tm * 5)) * 0.3 : cured ? (talk ? 0.2 + Math.abs(Math.sin(tm * 12)) * 0.6 : 0.15) : 0.7 + Math.abs(Math.sin(tm * 11)) * 0.7;
    u.tears.forEach((d, i) => { d.visible = !cured && !P.chew; d.position.y = 0.52 - ((tm * 0.7 + i * 0.5) % 1) * 0.35; });
    if (!cured && !P.chew && s.mode === 'play' && (P.next.ha -= dt) <= 0) {
      P.next.ha = 3 + Math.random() * 3;
      s.float(t('adv.fx.haha'), P.gig.position.clone().add(new THREE.Vector3(0.5, 2.0, 0)));
    }
    idleCrew(s, P, tm);
    if (P.grum.visible && !s.tweens.some((w) => w.obj === P.grum)) P.grum.position.y = SEA3 - 0.5 + Math.sin(tm * 1.8) * 0.06;
    animateGull(s, dt, P);
  },
};

function idleCrew(s, P, tm) {
  wobble(s, P.wob, tm);
  clawIdle(s, P.claw, tm);
  const talk = s.isTalking('granny');
  P.granny.userData.inner.scale.set(1.45, 1.45 * (1 + (talk ? Math.abs(Math.sin(tm * 14)) * 0.05 : Math.sin(tm * 2) * 0.015)), 1.45);
  P.granny.userData.knit.rotation.z = Math.sin(tm * 9) * 0.12;
}

// ---------- the cave ----------

const JAR_AT = [-0.55, 0.62, -1.15], BELL_AT = [3.7, 4.0, -0.5];

/** Lever the jar out from between the white stones. Then it gets quiet, and dark. */
function* leverJar(s) {
  const P = s.room.props;
  if (s.flag('s3.jar')) return;
  const sp = makeBigSpoon();
  sp.position.set(JAR_AT[0] + 0.75, 1.0, JAR_AT[2] + 0.45);
  sp.rotation.z = -0.5;
  s.room.group.add(sp);
  s.drop('bigSpoon');
  yield s.say('pip', 'adv.cave.lev1');
  s.sfx('creak');
  s.tween(sp, { rz: -1.15 }, 0.6, { ease: 'in' });
  yield s.wait(0.6);
  s.sfx('pop');
  s.tween(P.jar, { y: 2.6, rz: 2.5 }, 0.45, { ease: 'out' });
  s.tween(P.jar, { x: s.pip.position.x, y: 0.8, z: s.pip.position.z, rz: Math.PI * 2, s: 0.25 }, 0.45, { delay: 0.45, ease: 'in' });
  yield s.say('narr', 'adv.cave.lev2');
  P.jar.visible = false;
  s.give('jar');
  s.setFlag('s3.jar');
  yield s.say('pip', 'adv.cave.lev3');
  yield s.say('narr', 'adv.cave.lev4');
  yield s.say('cave', 'adv.cave.lev5');
  s.tween(P.upper, { y: 0 }, 0.7, { ease: 'in' });
  s.host.later(0.7, () => { s.sfx('thud'); if (s.room?.props === P) shutLight(s, true); });
  yield s.say('narr', 'adv.cave.lev6');
  s.face('pip', -1);
  yield s.say('pip', 'adv.cave.lev7');
  s.hint('adv.cave.lev8', 6);
}

/** Mine tickles the pink bell with every feather she has. */
function* tickleBell(s) {
  const P = s.room.props, gull = P.gull, sw = P.bell.userData.swing;
  if (!s.flag('s3.jar')) {
    s.tween(sw, { rz: 0.3 }, 0.2);
    s.tween(sw, { rz: 0 }, 0.6, { delay: 0.2, ease: 'back' });
    s.sfx('flap');
    yield* s.lines([MINE, ['pip', 'adv.cave.bell.early']]);
    return;
  }
  s.face('pip', 1);
  yield s.say('pip', 'adv.cave.tick1');
  const from = gull.getWorldPosition(new THREE.Vector3());
  gull.parent.remove(gull);
  s.room.group.add(gull);
  gull.position.copy(from);
  gull.rotation.set(0, 0, 0);
  gull.scale.setScalar(0.85);
  P.gullAway = true;
  s.sfx('flap');
  s.tween(gull, { x: BELL_AT[0] - 0.7, y: BELL_AT[1] - 1.3, z: BELL_AT[2] + 0.5 }, 0.8, { ease: 'out' });
  yield s.wait(0.8);
  for (let i = 0; i < 9; i++) {
    s.tween(sw, { rz: i % 2 ? 0.28 : -0.28 }, 0.16, { delay: i * 0.17 });
    s.tween(gull, { x: BELL_AT[0] + (i % 2 ? 0.7 : -0.7) }, 0.16, { delay: i * 0.17 });
    s.host.later(i * 0.17, () => s.sfx('tickle'));
  }
  s.tween(sw, { rz: 0 }, 0.3, { delay: 1.55 });
  yield s.say('narr', 'adv.cave.tick2');
  rumble(s, P, true);
  s.tween(P.upper, { y: 1.2 }, 1.6, { ease: 'inOut' });
  s.sfx('whoosh');
  yield s.say('cave', 'adv.cave.tick3');
  s.tween(gull, { x: s.pip.position.x, y: s.pipHead().y, z: s.pip.position.z }, 0.3, { ease: 'in' });
  yield s.wait(0.3);
  putGullOnHead(s, P);
  P.gullAway = false;
  yield s.say('pip', 'adv.cave.tick4');
  s.setFlag('s3.awake');
  s.sneezing = true;
  yield s.goRoom('back', 'sneezed');
  s.sneezing = false;
  yield* wakeUp(s);
}

function shutLight(s, shut) {
  const L = s.host.lights;
  if (!L) return;
  L.hemi.intensity = shut ? 0.95 : 1.35;
  L.sun.intensity = shut ? 0.55 : 1.5;
}

const mouth = {
  name: 'adv.room.mouth',
  sky: ['#c0506a', '#7a2f4c'],
  camera: { viewW: 13.6, viewH: 7.4, lookY: 2.35, pitch: 0.16, fov: 30 },
  entries: { start: { x: -3.2, z: 0.7, face: 1 }, door: { x: -4.7, z: 0.6, face: 1 } },
  walk: [[-4.8, -0.35, 4.4, 1.5]],

  lights(s, L) {
    if (!L) return;
    L.hemi.color.set(0xffd8d8);
    L.hemi.groundColor.set(0xb04a6a);
    L.sun.color.set(0xffe9d0);
    shutLight(s, !!s.flag('s3.jar'));
  },

  build(s, g) {
    const P = { next: {} };
    const rand = seeded(91);
    const shut = !!s.flag('s3.jar');
    // The whole room is one soft arch, darker the deeper it goes
    const wallM = toon(0xe8788e), deep = toon(0xb84a68);
    const wall = mesh(sharedGeo('adv-caveWall', () => new THREE.PlaneGeometry(26, 12)), wallM, 0, 4, -3.2, false);
    wall.receiveShadow = true;
    g.add(wall);
    for (let i = 0; i < 7; i++) { // ribs in the roof
      const r = mesh(sharedGeo('adv-caveRib', () => new THREE.TorusGeometry(3.4, 0.28, 10, 30, Math.PI)), toon(i % 2 ? 0xf08a9c : 0xe06a84), -4.6 + i * 1.75, 1.1 - Math.max(0, i - 4) * 0.35, -2.9 - i * 0.05, false);
      r.scale.set(0.62, 1.05, 0.6);
      g.add(r);
    }
    const roof = mesh(boxG(26, 2.2, 7), deep, 0, 6.5, -0.6, false);
    g.add(roof);
    for (let i = 0; i < 9; i++) { const d = mesh(sph(0.22 + rand() * 0.2, 10, 8), toon(0xd05a78), -5.4 + i * 1.3 + rand() * 0.5, 5.42, -1.6 + rand() * 1.8, false); d.scale.y = 1.2 + rand(); g.add(d); }
    // The carpet
    const floor = mesh(boxG(26, 0.4, 8), toon(0xc85a74), 0, -0.32, 0, false);
    g.add(floor);
    const carpet = mesh(sph(1, 36, 14), toon(0xff7f9a), 0.4, -0.22, 0.55, false);
    carpet.scale.set(6.4, 0.24, 1.55);
    carpet.receiveShadow = true;
    g.add(carpet);
    for (let i = 0; i < 44; i++) { const a = rand() * Math.PI * 2, q = Math.sqrt(rand()) * 0.92; const b = mesh(sph(0.06, 6, 5), toon(0xff9fb4), 0.4 + Math.cos(a) * 6.1 * q, 0.015 - q * q * 0.12, 0.55 + Math.sin(a) * 1.4 * q, false); b.scale.y = 0.5; g.add(b); }
    P.groove = mesh(boxG(9.5, 0.012, 0.07), toon(0xe0607c), 0.6, 0.02, 0.6, false);
    g.add(P.groove);
    // The way out: daylight behind two rows of white stones
    const out = new THREE.Group();
    out.position.set(-6.1, 0, -0.9);
    out.rotation.y = 0.95;
    g.add(out);
    out.add(mesh(sharedGeo('adv-caveOut', () => new THREE.CircleGeometry(1, 36)), basic(0xbfeaff), 0, 1.4, -0.35, false));
    out.children[0].scale.set(2.1, 1.75, 1);
    out.add(mesh(boxG(4.2, 0.7, 0.05), basic(0xf4e0b0), 0, 0.35, -0.3, false));
    P.day = out.children;
    const tooth = (x, y, up) => { const m = mesh(sph(0.36, 14, 10), toon(0xfffaf0), x, y, 0.1); m.scale.set(0.95, 1.15, 0.7); m.rotation.z = up ? 0 : Math.PI; return m; };
    for (let i = 0; i < 6; i++) out.add(tooth(-1.65 + i * 0.66, 0.28, true));
    P.upper = new THREE.Group();
    const gum = mesh(cylG(2.75, 2.75, 0.5, 40), toon(0xe06a84), 0, 3.55, -0.1, false);
    gum.rotation.x = Math.PI / 2;
    gum.scale.z = 0.95;
    P.upper.add(gum);
    for (let i = 0; i < 6; i++) P.upper.add(tooth(-1.65 + i * 0.66, 0.98, false));
    P.upper.position.y = shut ? 0 : 1.75;
    out.add(P.upper);
    // White stones along the back, all in a row, and the jar wedged between two of them
    P.stones = [];
    for (let i = 0; i < 9; i++) {
      const x = -3.9 + i * 0.84 + (i >= 4 ? 0.42 : 0);
      const m = mesh(sph(0.46, 16, 12), toon(0xfffaf0), x, 0.36, -1.45);
      m.scale.set(0.95, 1.1 + (i % 3) * 0.06, 0.75);
      g.add(m);
      P.stones.push(m);
      g.add(mesh(sph(0.42, 12, 8), toon(0xff8fa4), x, 0.02, -1.35, false));
    }
    P.jar = makeJar();
    P.jar.position.set(...JAR_AT);
    P.jar.rotation.z = 0.22;
    P.jar.scale.setScalar(0.95);
    P.jar.visible = !shut;
    g.add(P.jar);
    if (shut) { const sp = makeBigSpoon(); sp.position.set(JAR_AT[0] + 0.75, 1.0, JAR_AT[2] + 0.45); sp.rotation.z = -1.15; g.add(sp); }
    for (let i = 0; i < 26; i++) { const c = mesh(boxG(0.09, 0.05, 0.08), toon(i % 2 ? 0xc98a4a : 0xa8703a), 0.95 + (rand() - 0.5) * 1.5, 0.06 + rand() * 0.06, -0.62 + (rand() - 0.5) * 0.4, false); c.rotation.set(rand(), rand() * 3, rand()); g.add(c); }
    // The dark at the back
    const hole = mesh(sharedGeo('adv-caveHole', () => new THREE.CircleGeometry(1, 36)), basic(0x3a1024), 5.9, 1.7, -1.4, false);
    hole.scale.set(1.75, 2.3, 1);
    hole.rotation.y = -0.6;
    g.add(hole);
    const rim = mesh(sharedGeo('adv-caveRim', () => new THREE.TorusGeometry(1, 0.13, 10, 36)), toon(0xe06a84), 5.9, 1.7, -1.38, false);
    rim.scale.set(1.78, 2.33, 1);
    rim.rotation.y = -0.6;
    g.add(rim);
    // The pink bell
    P.bell = makePinkBell();
    P.bell.position.set(...BELL_AT);
    P.bell.add(mesh(cylG(0.28, 0.5, 1.5, 14), toon(0xe06a84), 0, 0.7, 0, false));
    g.add(P.bell);

    addMine(s, P);
    Object.assign(P.next, { drip: 2, rumble: 5 });
    return P;
  },

  actors: (s, P) => ({
    gull: mineActor(s, P),
    cave: { name: 'adv.room.mouth', css: ISLE_CSS, voice: 'isle', head: (v) => v.set(4.6, 3.1, -0.8) },
  }),

  self: SELF3,

  hotspots: [
    MINE_HS,
    {
      id: 'exit', name: 'adv.cave.exit', kind: 'exit', box: [-5.9, 1.4, -0.7, 2.4, 2.8, 2.2], walk: [-4.7, 0.6], face: -1,
      look: (s) => (s.flag('s3.jar') ? 'adv.cave.exit.shut' : 'adv.cave.exit.look'),
      go: (s) => (s.flag('s3.jar') ? 'adv.cave.exit.shut' : s.goRoom('back', 'cave')),
    },
    {
      id: 'jar', name: 'adv.cave.jar', kind: 'item', box: [JAR_AT[0], 1.0, JAR_AT[2], 0.9, 1.1, 0.7], when: (s) => !s.flag('s3.jar'), priority: 1, walk: [-1.35, 0.0], face: 1,
      look: 'adv.cave.jar.look', take: (s) => { rumble(s, s.room.props, true); return 'adv.cave.jar.take'; },
      useItem: { bigSpoon: leverJar, spoon: 'adv.cave.jar.spoon', gull: [MINE, ['pip', 'adv.cave.jar.gull']] },
    },
    {
      id: 'stones', name: 'adv.cave.stones', kind: 'object', box: [-0.3, 0.5, -1.4, 8.0, 1.0, 0.8], walk: (s) => s.clampWalk(s.pip.position.x, -0.1), face: 0,
      look: 'adv.cave.stones.look', use: 'adv.cave.stones.use',
      useItem: { spoon: function* ting(s) { [523, 587, 659, 196].forEach((f, i) => s.game.audio.tone(f, 0.18, { type: 'triangle', vol: 0.16, delay: i * 0.22 })); yield s.say('pip', 'adv.cave.stones.spoon'); } },
    },
    {
      id: 'crumbs', name: 'adv.cave.crumbs', kind: 'item', box: [0.95, 0.12, -0.6, 1.5, 0.35, 0.6], priority: 1, walk: [0.1, 0.0], face: 1,
      look: 'adv.cave.crumbs.look', take: 'adv.cave.crumbs.take',
    },
    {
      id: 'bell', name: 'adv.cave.bell', kind: 'object', box: [BELL_AT[0], 3.3, BELL_AT[2], 1.2, 1.7, 0.9], priority: 1, walk: [2.75, 0.4], face: 1,
      look: 'adv.cave.bell.look', use: 'adv.cave.bell.use', take: 'adv.cave.bell.use',
      useItem: { gull: tickleBell, spoon: 'adv.cave.bell.spoon', bigSpoon: 'adv.cave.bell.spoon', jar: 'adv.cave.bell.jar' },
    },
    {
      id: 'dark', name: 'adv.cave.dark', kind: 'object', box: [5.8, 1.7, -1.3, 2.6, 4.2, 0.6], walk: [4.1, 0.2], face: 1,
      look: 'adv.cave.dark.look', use: [['pip', 'adv.cave.dark.use'], ['cave', 'adv.cave.dark.echo'], ['pip', 'adv.cave.dark.echo2']],
    },
    {
      id: 'carpet', name: 'adv.cave.carpet', kind: 'object', box: [0.4, -0.05, 1.5, 11, 0.3, 1.2], priority: -1, walk: (s) => s.clampWalk(s.pip.position.x, 1.0), face: 0,
      look: 'adv.cave.carpet.look', use: (s) => { s.sfx('boing'); s.pipChar.squash(1.5); return 'adv.cave.carpet.use'; },
    },
  ],

  update(s, dt, P) {
    const tm = s.room.time, sw = P.bell.userData.swing;
    if (!s.tweens.some((w) => w.obj === sw)) sw.rotation.z = Math.sin(tm * 1.3) * 0.05;
    if ((P.next.drip -= dt) <= 0) {
      P.next.drip = 1.5 + Math.random() * 2;
      s.host.puffs.burst(new THREE.Vector3(-4 + Math.random() * 8, 4.6, -0.8), 0xffd0dc, { count: 1, size: 0.16, life: 1.2, speed: 0.2 });
    }
    if (!s.flag('s3.jar') && s.mode === 'play' && (P.next.rumble -= dt) <= 0) {
      P.next.rumble = 9 + Math.random() * 6;
      rumble(s, P);
      s.float(t('adv.fx.rumble'), new THREE.Vector3(JAR_AT[0], 2.2, JAR_AT[2]));
    }
    animateGull(s, dt, P);
  },
};

// ---------- the last picture ----------

const voyage = {
  name: 'adv.title',
  sky: ['#ff9f7a', '#ffe6b0'],
  camera: { viewW: 21, viewH: 11.6, lookY: 3.9, pitch: 0.12, fov: 30 },
  entries: { start: { x: 0, z: 0, face: 1 } },
  walk: [[0, 0, 0, 0]],

  lights(s, L) {
    if (!L) return;
    L.hemi.color.set(0xffe6d0);
    L.hemi.groundColor.set(0x9a80b0);
    L.hemi.intensity = 1.4;
    L.sun.color.set(0xffd8a0);
    L.sun.intensity = 1.9;
  },

  build(s, g) {
    const P = { next: {}, laugh: 0 };
    const rand = seeded(77);
    seaAndSky(g, P, rand, { seaY: 0, sea: 0x4a86d0, pink: true });
    const sun = mesh(sharedGeo('adv-sun3', () => new THREE.CircleGeometry(9, 48)), basic(0xfff0a8), 13, 6, -98, false);
    g.add(sun);
    P.big = makeBigPudding();
    P.big.position.set(1.2, -0.75, 1);
    g.add(P.big);
    setFace(P, 'happy');
    // The Soggy Biscuit in tow, on the end of Granny's scarf
    P.ship = shipWithPants();
    P.ship.scale.setScalar(0.72);
    P.ship.position.set(-8.6, 0.1, 0.2);
    g.add(P.ship);
    g.add(makeScarf([[-2.6, 4.0, -0.7], [-3.9, 2.4, 0.2], [-5.2, 1.5, 0.4], [-6.6, 1.2, 0.3]], { w: 0.3 }));
    // Foam at the bow (sideways)
    P.foam = [];
    for (let i = 0; i < 16; i++) { const a = -0.5 + (i / 15) * 2.6; const f = mesh(sph(0.3, 8, 6), toon(0xffffff), 1.2 + Math.cos(a) * 4.75, 0.05, -3 + Math.sin(a) * 4.75, false); f.scale.y = 0.5; f.userData.a = a; g.add(f); P.foam.push(f); }
    // Everybody on the head, in front of the town
    const on = (o, x, z, sc = 1) => { o.position.set(x, 5.2, z); o.scale.multiplyScalar(sc); P.big.add(o); return o; };
    P.wob = on(makeWobbles(), 0.75, -1.15);
    P.claw = on(makeClawdia(), 1.85, -1.25);
    P.claw.userData.hat.visible = true;
    P.granny = on(makeGranny(), -2.0, -1.4, 0.8);
    P.gig = on(makeHaha(), 2.9, -1.9, 0.8);
    P.grum = makeGrumbleton();
    P.grum.position.set(7.6, -0.45, 2.4);
    P.grum.rotation.set(0, -0.4, 0.5);
    g.add(P.grum);
    addMine(s, P);
    s.pip.position.copy(P.big.localToWorld(new THREE.Vector3(-0.6, 5.2, -1.0)));
    return P;
  },

  actors: crewActors,
  hotspots: [],

  update(s, dt, P) {
    const tm = s.room.time;
    moveSea(s, dt, P, 0, 7);
    animateBig(s, dt, P);
    P.big.position.y = -0.75 + Math.sin(tm * 1.1) * 0.12;
    P.big.rotation.z = Math.sin(tm * 0.8) * 0.02;
    P.ship.position.y = 0.1 + Math.sin(tm * 1.5) * 0.1;
    P.ship.rotation.z = Math.sin(tm * 1.2) * 0.05;
    P.grum.position.y = -0.45 + Math.sin(tm * 1.8) * 0.08;
    P.foam.forEach((f, i) => f.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(tm * 3 + i * 1.7))));
    P.big.updateWorldMatrix(true, false);
    s.pip.position.copy(P.big.localToWorld(new THREE.Vector3(-0.6, 5.2, -1.0)));
    const u = P.gig.userData;
    u.inner.rotation.z = Math.sin(tm * 8) * 0.07;
    u.mouth.scale.y = 0.7 + Math.abs(Math.sin(tm * 11)) * 0.7;
    idleCrew(s, P, tm);
    animateGull(s, dt, P);
  },
};

export const SCENE3_ROOMS = { back, mouth, voyage };

// ---------- start of scene 3 ----------

function* intro3(s) {
  const P = s.room.props;
  s.face('pip', 1);
  yield s.wait(0.5);
  yield* s.lines([['narr', 'adv.s3.intro1'], ['pip', 'adv.s3.intro2'], ['claw', 'adv.s3.intro3']]);
  yield s.walk(-3.2, 2.1);
  s.face('pip', 0);
  yield* s.lines([['pip', 'adv.s3.intro4'], ['wob', 'adv.s3.intro5'], ['pip', 'adv.s3.intro6']]);
  yield s.walk(-5.6, 1.8);
  s.face('pip', -1);
  yield* s.lines([['sign', 'adv.s3.intro7'], ['pip', 'adv.s3.intro8'], ['claw', 'adv.s3.intro9']]);
  rumble(s, P, true);
  s.float(t('adv.fx.rumble'), new THREE.Vector3(1.4, 2.7, 1.2));
  s.face('pip', 1);
  yield* s.lines([['narr', 'adv.s3.intro10'], ['wob', 'adv.s3.intro11'], ['pip', 'adv.s3.intro12']]);
  s.hint('adv.s3.goal', 12);
}

/** Continue after scene 2: move the save on to scene 3 and play the intro. */
export function startScene3(s) {
  const sv = s.save;
  sv.scene = 3;
  Object.assign(sv.flags, { gullOnHead: true, 's2.hole': true, 's2.sail': true, 's2.pants': true, 's2.wob': true, 's2.claw': true, 's2.townOpen': true, 'sq.coin': true });
  sv.inventory = ['spoon', 'gull'];
  sv.pos = null;
  s.loadRoom('back', 'intro');
  s.persist();
  s.run(intro3);
}
