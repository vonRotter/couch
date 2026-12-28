// What stands round the game: the profile from Couch and its save, the pause menu, the settings, and the way home.
import { open, close, ready, sim, press, pause, pick, mash, test, assert, done, KID, BASE } from './helper.mjs';

const store = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const shown = (page) => page.evaluate(() => window.game.pause?.el.innerText || '');

let page = await open();
await test('opened from Couch: the child plays as themselves, and the address is tidy again', async () => {
  const r = await page.evaluate(() => { const p = window.game.roster.players[0]; return [p.name, p.profileId, p.colorIndex, p.hat, window.game.roster.storeKey, location.search]; });
  assert(r.join('|') === `Tess|${KID.id}|1|2|p.${KID.id}.__GAME__|`, r.join('|'));
});

await test('twenty seconds of any keys at all: no errors, and still in the game', async () => {
  const key = await mash(page, { seconds: 20, seed: 7 });
  assert(key === '__KEY__' && !page.errors.length, `${key}\n${page.errors.join('\n')}`);
});

await test('Esc pauses (the game stands still), and every row does what it says', async () => {
  const items = await pause(page);
  for (const k of ['resume', 'assist', 'sound', 'voice', 'lang', 'title', 'home']) assert(items?.includes(k), `no ${k}: ${items}`);
  const t0 = await page.evaluate(() => window.game.current.time);
  await sim(page, 1);
  assert(await page.evaluate(() => window.game.current.time) === t0, 'the game went on');
  assert((await shown(page)).includes('Tess'), 'not who is playing');
  await pick(page, 'sound');
  assert(await page.evaluate(() => window.game.audio.muted && !!window.game.pause), 'sound');
  await pick(page, 'sound');
  await pick(page, 'lang');
  assert(/Fortsett|Tilbake til Couch/.test(await shown(page)), await shown(page));
  await pick(page, 'lang');
  await pick(page, 'voice');
  assert((await store(page, 'couch-party.profiles'))[0].voice === true, 'read aloud is not on the profile');
  await pick(page, 'voice'); await pick(page, 'voice');
  assert((await store(page, 'couch-party.profiles'))[0].voice === false, 'read aloud does not go off again');
  await pick(page, 'assist');
  assert(await page.evaluate(() => !!window.game.assistMenu && !window.game.pause), 'no help page');
  await page.evaluate(() => window.game.assistMenu.close());
  assert(await page.evaluate(() => !!window.game.pause), 'not back in the pause menu');
  await pick(page, 'resume');
  assert(await page.evaluate(() => !window.game.pause), 'did not go on');
});

await test('"Help me play" is the child\'s own: what was chosen in Couch counts here, and the other way', async () => {
  await page.evaluate(() => { const A = window.game.assist; A.saveSettings('tess-1', { ...A.profileSettings('tess-1'), speed: 0.75, text: 2 }); });
  await sim(page, 0.1);
  const kid = (await store(page, 'couch-party.profiles'))[0];
  assert(kid.assist.speed === 0.75 && kid.name === 'Tess' && kid.hat === 2, JSON.stringify(kid));
  const t0 = await page.evaluate(() => window.game.current.time);
  await sim(page, 2);
  const dt = await page.evaluate(() => window.game.current.time) - t0;
  assert(Math.abs(dt - 1.5) < 0.1, `2 s at 75 %: ${dt}`);
});

await test('a pad picked up takes over at its first press; its B closes the pause menu', async () => {
  await page.evaluate(() => {
    window.pad = { id: 'Xbox', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => [window.pad];
  });
  const tap = async (b) => { for (const on of [true, false]) { await page.evaluate(([b, on]) => { window.pad.buttons[b].pressed = on; }, [b, on]); await sim(page, 1 / 30); } };
  await tap(0);
  assert(await page.evaluate(() => window.game.roster.players[0].deviceId) === 'gp0', 'still the keyboard');
  await tap(9);
  assert(await page.evaluate(() => !!window.game.pause), 'Start does not pause');
  await tap(1);
  assert(await page.evaluate(() => !window.game.pause), 'B does not go back');
  await press(page, 'KeyE');
  assert(await page.evaluate(() => window.game.roster.players[0].deviceId) === 'kb0', 'the keyboard does not take over again');
});

await test('"Back to Couch" leads back to where the child came from, with the play time written down', async () => {
  await pause(page);
  await Promise.all([page.waitForURL(/home\.html#solo$/, { timeout: 30000 }), pick(page, 'home').catch(() => {})]); // (the page may be gone before the key is let go)
  const T = await store(page, 'p.tess-1.time.__GAME__');
  assert(T.v === 1 && Object.values(T.days)[0] > 10, JSON.stringify(T));
});
await close(page);

page = await open({ profile: null });
await test('a guest: no profile needed, a save of its own, nothing told to Couch, home is still there', async () => {
  await mash(page, { seconds: 5, seed: 3 });
  await page.evaluate(() => { window.game.tell('test'); window.game.keep(); });
  const r = await page.evaluate(() => [window.game.roster.storeKey, window.game.roster.players[0].name, Object.keys(localStorage).filter((k) => k.startsWith('p.')).join()]);
  assert(r.join('|') === '__GAME__|Coral|', r.join('|'));
  assert((await pause(page)).includes('home') && !page.errors.length, page.errors.join('\n'));
});
await close(page);

page = await open({ link: false, storage: { 'couch.profile': { id: KID.id, name: KID.name } } });
await test("opened by its own address: the last child who played in Couch, and events are told once", async () => {
  const r = await page.evaluate(() => { window.game.tell('x'); const a = localStorage.getItem('p.tess-1.island.from.__GAME__'); window.game.tell('x'); return [window.game.roster.players[0].name, JSON.parse(a).done.x > 0, a === localStorage.getItem('p.tess-1.island.from.__GAME__')]; });
  assert(r.join() === 'Tess,true,true', r.join());
});
await test('a return address on another site is not followed', async () => {
  await page.goto(`${BASE}?${new URLSearchParams({ profile: 'tess-1', name: 'Tess', return: 'https://example.com/x' })}`);
  await ready(page);
  const s = await page.evaluate(() => JSON.parse(sessionStorage.getItem('couch.session')));
  assert(s.back === '', s.back);
});
await close(page);
done();
