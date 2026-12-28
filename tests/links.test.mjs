// The ways into Couch and out of it (core/link.js, main.js follow and launchGuest, visit.html), and what a game played
// together leaves for each child's island (core/coop.js).
import { open, close, child, sim, press, at, setTime, test, assert, done, BASE } from './helper.mjs';

const page = await open();
const waitScene = (name) => page.waitForFunction((n) => window.game?.current?.constructor?.name === n && !window.game.switching, name, { timeout: 60000 });
/** Do something that leaves the page, and see where it goes (the game over there is not here to open). */
async function leaves(act) {
  let url = null;
  const catcher = (r) => { url = r.request().url(); r.fulfill({ contentType: 'text/html', body: 'gone' }); };
  await page.route('https://vonrotter.github.io/**', catcher);
  await page.evaluate(act);
  await page.waitForURL('https://vonrotter.github.io/**', { timeout: 30000 });
  await page.unroute('https://vonrotter.github.io/**', catcher);
  return new URL(url);
}
await child(page);
const id = await page.evaluate(() => window.game.solo.profile.id);
const ISLAND = 'https://vonrotter.github.io/island/?profile=x';

await test('a toy leads to its game with who plays, the language, and the way home', async () => {
  const u = await leaves(() => window.game.launchGuest('island', { play: 'snake' })), q = u.searchParams;
  assert(u.pathname === '/island/' && q.get('profile') === id && q.get('name') === 'Tess' && q.get('lang') === 'en' && q.get('play') === 'snake', u.href);
  assert(q.get('return') === `${BASE}#solo`, q.get('return'));
  await page.goto(q.get('return'));
  await waitScene('RoomScene');
  assert(await page.evaluate(() => window.game.solo.profile.id) === id && !page.url().includes('#'), 'home as the same child');
});

await test('?play= starts one game at the chosen level, with whichever controls are pressed first, and goes back after it', async () => {
  const opts = JSON.stringify({ school: 'math', schoolLevel: 2, size: 1, evil: 'x' });
  await page.goto(`${BASE}?${new URLSearchParams({ play: 'math', opts, profile: id, return: ISLAND })}`);
  await page.waitForFunction(() => window.game?.current?.key === 'math', null, { timeout: 60000 });
  const r = await page.evaluate(() => { const G = window.game; return { solo: G.solo.profile.id, level: G.roster.progress.school.levels.math, evil: G.current.opts?.evil, scene: G.current.schoolId }; });
  assert(r.solo === id && r.level === 2 && !r.evil && r.scene === 'math', JSON.stringify(r));
  await press(page, 'ArrowUp');
  assert(await page.evaluate(() => window.game.roster.players[0].deviceId) === 'kb1', 'the arrow keys took over');
  const u = await leaves(() => window.game.goHub('math'));
  assert(u.href === ISLAND, u.href);
});

await test('a way back to another site is refused: the game ends in the living room; an unknown game or child gives the start screen', async () => {
  await page.goto(`${BASE}?${new URLSearchParams({ play: 'golf', profile: id, return: 'https://example.com/' })}`);
  await page.waitForFunction(() => window.game?.current?.key === 'golf', null, { timeout: 60000 });
  await page.evaluate(() => window.game.goHub('golf'));
  await waitScene('RoomScene');
  for (const q of [{ play: '__proto__', profile: id }, { play: 'nothing', profile: id }, { play: 'golf', profile: 'nobody' }, { together: 'nobody' }]) {
    await page.goto(`${BASE}?${new URLSearchParams(q)}`);
    await waitScene('StartScene');
  }
});

await test('?together= is the shared island with that child in it, and the ferry home goes to their own island', async () => {
  await page.goto(`${BASE}?together=${id}`);
  await waitScene('HubScene');
  await sim(page, 0.5);
  const r = await page.evaluate(() => { const G = window.game; return { who: G.roster.players.map((p) => p.profileId), solo: G.solo, store: G.roster.storeKey, url: location.search }; });
  assert(r.who.join() === id && !r.solo && r.store === 'couch-party.v1' && !r.url, JSON.stringify(r));
  const u = await leaves(() => window.game.goHome());
  assert(u.pathname === '/island/' && u.searchParams.get('profile') === id && u.searchParams.get('from') === 'ferry', u.href);
});

await test('games finished together: coins once a day for each game, a badge the first time, a decoration at the third', async () => {
  await page.goto(BASE);
  await waitScene('StartScene');
  await setTime(page, at(2026, 11, 18));
  const r = await page.evaluate(async (id) => {
    const { coopReward } = await import('/src/core/coop.js'), out = [];
    localStorage.removeItem(`p.${id}.coop`);
    for (const k of ['kart', 'kart', 'golf', 'cook']) out.push(coopReward(id, k));
    return { out, box: JSON.parse(localStorage.getItem(`p.${id}.coop`)) };
  }, id);
  assert(r.out[0].coins === 15 && r.out[0].badge && r.out[1] === null && !r.out[2].deco && r.out[3].deco === 'coopPennants', JSON.stringify(r.out));
  assert(r.box.pending.length === 1 && JSON.stringify(r.box.pending[0]) === JSON.stringify({ day: '2026-11-18', games: ['kart', 'golf', 'cook'], badges: ['kart', 'golf', 'cook'], coins: 45, decos: ['coopPennants'] }), JSON.stringify(r.box));
  await setTime(page, at(2026, 11, 19));
  const next = await page.evaluate(async (id) => { const { coopReward } = await import('/src/core/coop.js'); const x = coopReward(id, 'kart'); return [x.coins, x.badge, JSON.parse(localStorage.getItem(`p.${id}.coop`)).pending.length]; }, id);
  assert(next.join() === '15,false,2', next.join());
});

await test('Tenning opens in our own page: its site hears nothing about the child', async () => {
  await child(page, { name: 'Ola' });
  await page.route('https://tenning.ymse.land/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body>the other game</body>' }));
  const asked = [];
  page.on('request', (q) => { if (q.url().startsWith('https://tenning')) asked.push([q.url(), q.headers().referer || '']); });
  await Promise.all([page.waitForURL(/visit\.html/, { timeout: 20000 }), page.evaluate(() => window.game.launchGuest('tenning'))]);
  await page.frameLocator('iframe').locator('text=the other game').waitFor({ timeout: 10000 });
  const q = new URL(page.url()).searchParams;
  assert([...q.keys()].sort().join() === 'game,lang,return' && q.get('return') === `${BASE}#solo`, page.url());
  assert(asked.length >= 1 && asked.every(([u, ref]) => u === 'https://tenning.ymse.land/' && !ref), JSON.stringify(asked));
  assert(await page.locator('#name').innerText() === 'Tenning' && /← Back/.test(await page.locator('#home').innerText()), 'the bar');
});

await test('its bar leads back: by holding Select on a controller (a tap does not), and by the button', async () => {
  await page.evaluate(() => { const b = [...Array(17)].map(() => ({ pressed: false, value: 0 })); window.__pad = b; navigator.getGamepads = () => [{ connected: true, buttons: b, axes: [0, 0] }]; });
  await page.waitForFunction(() => /Select/.test(document.getElementById('pad').textContent));
  await page.evaluate(() => { window.__pad[8].pressed = true; });
  await page.waitForTimeout(250);
  await page.evaluate(() => { window.__pad[8].pressed = false; });
  await page.waitForTimeout(400);
  assert(/visit\.html/.test(page.url()), 'a tap is the game\'s own');
  await page.evaluate(() => { window.__pad[8].pressed = true; });
  await waitScene('RoomScene');
  await page.goto(`${BASE}visit.html?${new URLSearchParams({ game: 'tenning', lang: 'no', return: ISLAND })}`);
  assert(/← Tilbake/.test(await page.locator('#home').innerText()), 'in Norwegian');
  const u = await leaves(() => document.getElementById('home').click());
  assert(u.href === ISLAND, u.href);
  await page.goto(`${BASE}visit.html?game=tenning&return=${encodeURIComponent('https://example.com/')}`);
  await page.locator('#home').click();
  await waitScene('RoomScene');
});

await test('the page opens only the games we list, never an address from the link', async () => {
  for (const g of ['https://example.com/', '__proto__', 'constructor', '']) {
    await page.goto(`${BASE}visit.html?game=${encodeURIComponent(g)}`);
    await page.waitForSelector('#at p');
    assert(await page.locator('iframe').count() === 0 && /no game here/.test(await page.locator('#at').innerText()), g);
  }
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
