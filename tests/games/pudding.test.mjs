// The Secret of Pudding Island: the whole story, all three scenes, solved the way a player would.
import { open, close, test, assert, done } from '../lively/helper.mjs';
import { hub } from './games.mjs';
import { openPudding, doneTwo } from './puddingbot.mjs';

const page = await open();
await hub(page, 1);
const run = (fn, arg) => page.evaluate(fn, arg);

await test('scene 1: the barrel, the seagull, the duel, and To be continued', async () => {
  await openPudding(page);
  const r = await run(async () => {
    const { adv } = window; await adv.start('new');
    await adv.act('barrel'); await adv.act('gull', null, 'duck');
    await adv.act('grum', 'talk', null, ['adv.dock.o.real', 'adv.dock.o.what']);
    if (!adv.flag('duelWon')) await adv.act('grum', 'talk', null, ['adv.dock.o.duel']);
    const p = window.game.roster.progress.adventure;
    return { won: adv.flag('duelWon'), done: p.done, scene: p.scene, end: adv.k.state };
  });
  assert(r.won && r.done && r.scene === 1 && r.end !== 'play', JSON.stringify(r));
});

await test('scene 2: a hole, a sail, and a crew; the ship leaves', async () => {
  const sv = await run(() => window.game.roster.progress.adventure);
  await openPudding(page, sv);
  const r = await run(async () => {
    const { adv } = window; await adv.start('continue');
    await adv.act('gangway'); await adv.act('town');
    await adv.act('mine', 'talk'); await adv.act('fountain', null, 'spoon');
    await adv.act('claw', 'talk', null, ['adv.claw.o.crew', 'adv.claw.o.practice']);
    for (let i = 0; i < 4 && !adv.flag('claw.won'); i++) await adv.act('claw', 'talk', null, ['adv.claw.o.spar']);
    await adv.act('claw', null, 'note');
    await adv.act('parlor'); await adv.act('granny', null, 'coin');
    await adv.act('granny', 'talk', null, ['adv.gran.o.hole']);
    for (let i = 0; i < 4 && !adv.flag('gran.beaten'); i++) await adv.act('granny', 'talk', null, ['adv.gran.o.duel']);
    await adv.act('door'); await adv.act('dockpath'); await adv.act('gangway');
    await adv.act('mast', null, 'pants'); await adv.act('hole', null, 'pudding');
    const p = window.game.roster.progress.adventure;
    return { done: p.done2, scene: p.scene, room: p.room, end: adv.k.state };
  });
  assert(r.done && r.scene === 2 && r.room === 'deck' && r.end !== 'play', JSON.stringify(r));
});

await test('scene 3: the biscuit, the scarf, the cave, the sneeze, the last duel, and The End', async () => {
  const sv = await run(() => window.game.roster.progress.adventure);
  await openPudding(page, sv);
  const r = await run(async () => {
    const { adv } = window, { e } = adv, out = {}; await adv.start('continue');
    out.start = [e.save.scene, e.room.id, adv.items()].join();
    // in the wrong order first: nothing opens before its time
    await adv.act('crack', 'look'); await adv.act('crack');
    await adv.act('crate'); out.soggy = (await adv.act('gig', null, 'biscuit')).includes('gig:adv.gig.soggy2') && e.has('biscuit');
    await adv.act('gig', 'talk', null, ['adv.gig.o.stop', 'adv.gig.o.joke']);
    await adv.act('nose', null, 'biscuit'); await adv.act('gig', null, 'dryBiscuit'); out.cured = adv.flag('s3.cured');
    await adv.act('scarf'); await adv.act('scarf'); out.alone = !adv.flag('s3.pulled');
    await adv.act('claw', 'talk', null, ['adv.s3claw.o.pull']);
    await adv.act('wob', 'talk', null, ['adv.s3wob.o.pull', 'adv.s3wob.o.hat', 'adv.s3wob.o.eat', 'adv.s3wob.o.friend']);
    await adv.act('scarf'); out.pulled = [adv.flag('s3.pulled'), e.has('bigSpoon')].join();
    await adv.act('crack', null, 'bigSpoon'); await adv.act('cave'); out.cave = e.room.id;
    await adv.act('bell', null, 'gull'); out.early = e.room.id;
    await adv.act('jar', 'take'); await adv.act('jar', null, 'bigSpoon'); await adv.act('exit'); out.shut = [e.room.id, adv.items()].join();
    await adv.act('bell', null, 'gull'); out.awake = [e.room.id, adv.flag('s3.awake'), e.room.props.mood].join();
    // the duel without the new comebacks: lost, with hints; nothing is taken away
    const lost = await adv.act('isle', 'talk', null, ['adv.isle.o.duel']); out.lost = lost.includes('isle:adv.isle.lost3') && !adv.flag('s3.won'); out.hint = lost.some((l) => l.includes('adv.isle.miss.sneeze'));
    await adv.act('gig', 'talk', null, ['adv.gig.o.sneeze']); await adv.act('wob', 'talk', null, ['adv.s3wob.o.sleep']); await adv.act('granny', 'talk', null, ['adv.s3gran.o.admiral', 'adv.s3gran.o.cookies']); await adv.act('town', 'look');
    out.learned = ['sneeze', 'nap', 'admiral', 'socks'].every((c) => e.save.comebacks.includes(c));
    const won = await adv.act('isle', 'talk', null, ['adv.isle.o.duel']); out.won = won.includes('isle:adv.isle.hit.4') && !won.includes('isle:adv.isle.lost1');
    const p = window.game.roster.progress.adventure; out.end = [p.done3, p.scene, p.room, p.starsGiven3, adv.k.state !== 'play'].join(); out.items = p.inventory.join(); return out;
  });
  assert(r.start === '3,back,gull,spoon' && r.soggy && r.cured && r.alone && r.pulled === 'true,true' && r.cave === 'mouth' && r.early === 'mouth' && r.shut === 'mouth,gull,jar,spoon' && r.awake === 'back,true,grumpy', JSON.stringify(r));
  assert(r.lost && r.hint && r.learned && r.won && r.end === 'true,3,back,true,true' && r.items === 'spoon,gull', JSON.stringify(r));
});

await test('afterwards: the title says it is done, and "Onward!" shows the last picture again', async () => {
  const sv = await run(() => window.game.roster.progress.adventure);
  await openPudding(page, sv);
  const r = await run(async () => { const { adv } = window, sub = adv.e.titleSub(); await adv.start('continue'); const room = adv.e.room.id; await adv.act('isle', 'talk', null, ['adv.isle.o.onward']); return { sub, room, now: adv.e.room.id, key: window.game.roster.progress.adventure.room }; });
  assert(r.sub.includes('The end') && r.room === 'back' && r.now === 'voyage' && r.key === 'back', JSON.stringify(r));
});

await test('Help me play can solve every puzzle of scene 3, one after the other', async () => {
  await openPudding(page, doneTwo());
  const r = await run(async () => {
    const { adv } = window, { e } = adv; await adv.start('continue');
    const m = await import('/src/scenes/adventure/skip.js'), ids = [];
    for (let i = 0; i < 9; i++) { const p = m.currentPuzzle(e); if (!p) break; ids.push(p.id); m.skipPuzzle(e, p); await adv.settle(p.id === 'isle' ? ['adv.isle.o.duel'] : []); }
    return { ids: ids.join(), done: window.game.roster.progress.adventure.done3 };
  });
  assert(r.ids === 'dry,cure,pull,knock,jar,bell,isle' && r.done, JSON.stringify(r));
});

await test('everything on the beach and in the cave answers to every verb and every item (no missing text)', async () => {
  await openPudding(page, doneTwo());
  const r = await run(async () => {
    const { adv } = window, { e } = adv, { t } = await import('/src/core/i18n.js'); await adv.start('continue'); const bad = []; let n = 0;
    const base = JSON.stringify(e.save);
    const states = [['back', {}], ['back', { 's3.cured': 1, 's3.pulled': 1 }], ['mouth', { 's3.open': 1, 's3.cured': 1, 's3.pulled': 1, 'cave.seen': 1 }], ['back', { 's3.open': 1, 's3.cured': 1, 's3.pulled': 1, 's3.jar': 1, 's3.awake': 1 }], ['back', { 's3.open': 1, 's3.cured': 1, 's3.pulled': 1, 's3.jar': 1, 's3.awake': 1, 's3.won': 1 }]];
    for (const [room, flags] of states) {
      const reset = () => { e.save = JSON.parse(base); Object.assign(e.save.flags, flags); e.save.inventory = ['spoon', 'gull', 'biscuit', 'bigSpoon', 'jar']; e.script = null; e.mode = 'play'; e.pending = null; e.loadRoom(room, 'start'); };
      reset();
      const ids = e.hotspots().map((h) => h.id);
      for (const id of ids) for (const v of ['look', 'use', 'take', '+spoon', '+gull', '+jar']) {
        reset(); const from = adv.said.length; e.interact(e.hotspots().find((h) => h.id === id), v[0] === '+' ? 'useOn' : v, v[0] === '+' ? v.slice(1) : null);
        for (let i = 0; i < 260 && (e.mode === 'script' || e.walker); i++) adv.tick();
        const said = adv.said.slice(from); n++;
        if (!said.length && !['cave', 'exit'].includes(id)) bad.push(`${room} ${id} ${v}: silent`);
        for (const s of said) { const k = s.split(':')[1]; if (t(k) === k) bad.push(k); }
        if (n % 12 === 0) await new Promise((r) => setTimeout(r, 0));
      }
    }
    return { n, bad: [...new Set(bad)] };
  });
  assert(r.n > 200 && !r.bad.length, JSON.stringify(r));
});

await close(page);
done();
