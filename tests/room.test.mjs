// The living room (src/scenes/room): walking, every toy reachable and starting its game, coming home, the menu, the
// television, the mirror, the cat, photos of games won, mouse and gamepad, both languages.
//   npx vite --port 5191 --strictPort &  then  GAME_URL=http://localhost:5191/ node tests/room.test.mjs
import assert from 'assert';
import { open, close, sim, press } from './helper.mjs';

const R = (page, fn, arg) => page.evaluate(([src, arg]) => (0, eval)(`(${src})`)(window.game.current, window.game, arg), [String(fn), arg]);
const at = (page, name) => page.waitForFunction((n) => window.game.current?.constructor?.name === n && !window.game.switching, name, { timeout: 60000 });

async function home(page, { progress = {}, guests = {}, hour = 14 } = {}) {
  await page.evaluate(async ([progress, guests, hour]) => {
    const d = new Date(); d.setHours(hour, 0, 0, 0); window.__islandTimeOffset = d - Date.now();
    const P = await import('/src/core/profiles.js');
    const prof = P.createProfile({ name: 'Tess', colorIndex: 1 });
    localStorage.setItem(P.soloSaveKey(prof.id), JSON.stringify({ stars: 0, progress }));
    for (const [g, ev] of Object.entries(guests)) localStorage.setItem(`p.${prof.id}.island.from.${g}`, JSON.stringify({ v: 1, done: Object.fromEntries(ev.map((e) => [e, 1])) }));
    window.game.audio.ensure();
    window.game.enterSolo(prof, 'kb0');
  }, [progress, guests, hour]);
  await at(page, 'RoomScene');
  await sim(page, 0.6);
}
const hold = async (page, code, s) => {
  await page.evaluate((c) => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true })), code);
  await sim(page, s);
  await page.evaluate((c) => window.dispatchEvent(new KeyboardEvent('keyup', { code: c, key: c, bubbles: true })), code);
  await sim(page, 1 / 30);
};

const tests = {
  async 'walk: about the room, and never through the furniture'(page) {
    await home(page);
    const a = await R(page, (r) => [r.pos.x, r.pos.y]);
    await hold(page, 'KeyD', 0.7);
    const b = await R(page, (r) => [r.pos.x, r.pos.y]);
    assert(b[0] > a[0] + 1, `went right: ${a} ${b}`);
    // a random walk: always inside the room, and never inside anything
    const bad = await R(page, (r) => {
      let s = 3, out = [];
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      let dx = 1, dz = 0;
      for (let i = 0; i < 6000; i++) {
        if (i % 40 === 0) { const a = rnd() * 6.28; dx = Math.cos(a); dz = Math.sin(a); }
        r.walk(1 / 30, dx, dz);
        if (Math.abs(r.pos.x) > 9.7 || r.pos.y < -5.2 || r.pos.y > 5.3) out.push(['room', r.pos.x, r.pos.y]);
        for (const o of r.solid) { const c = Math.cos(o.a), n = Math.sin(o.a), x = r.pos.x - o.x, z = r.pos.y - o.z; if (Math.abs(x * c - z * n) < o.hw && Math.abs(x * n + z * c) < o.hd) out.push([o.x, o.z]); }
      }
      return out.slice(0, 3);
    });
    assert.deepEqual(bad, []);
  },

  async 'toys: from anywhere you can walk to each one by yourself, and only its own name shows'(page) {
    await home(page);
    const res = await R(page, (r) => {
      const out = [], use = r.use;
      let got = null;
      r.use = (o) => { got = o; };
      for (const from of [[-1.2, 4.6], [6.6, -2.4], [-6, 2.6]]) for (const o of r.things) {
        r.pos.set(...from); r.collide(r.pos); got = null; r.goTo(o);
        let n = 0;
        while (!got && n++ < 330) r.autoWalk(1 / 30);
        const d = Math.hypot(r.pos.x - o.stand[0], r.pos.y - o.stand[1]), near = r.nearest();
        out.push({ id: o.id || o.name, ok: got === o, jumped: n > 270, d, near: near === o, free: (() => { const p = r.pos.clone(); r.collide(p); return p.distanceTo(r.pos) < 0.02; })() });
      }
      r.use = use;
      return out;
    });
    const bad = res.filter((x) => !x.ok || x.jumped || x.d > 0.2 || !x.near || !x.free);
    assert.deepEqual(bad, [], 'every toy is reached on foot');
  },

  async 'toys: each one starts its own game'(page) {
    await home(page);
    const res = await R(page, (r, G) => {
      const log = [], keep = { guest: G.launchGuest, start: G.startGame, tog: G.goTogether };
      G.launchGuest = (n) => log.push(`guest ${n}`); G.startGame = (k, o) => log.push(`game ${k}${o?.mode ? ` ${o.mode}` : ''}`); G.goTogether = () => log.push('together');
      for (const o of r.toys) { r.mode = 'walk'; r.dream = null; r.k = 0; r.sayEl?.remove(); r.use(o); if (r.mode === 'menu') { log.push(`tv ${r.list.rows().length}`); r.closeList(); continue; } for (let i = 0; i < 90; i++) r.update(1 / 30); }
      G.launchGuest = keep.guest; G.startGame = keep.start; G.goTogether = keep.tog;
      return log;
    });
    assert.deepEqual(res, ['guest pillowkeep', 'guest lighthousecaves', 'guest puddingisland', 'guest soulspire', 'guest beanopocene', 'guest crystalcaves', 'guest aquarium', 'tv 11', 'guest knightsandbuilders', 'guest beanbrigade', 'guest grumbleguides', 'guest island', 'guest starhop', 'guest tachyon', 'guest foothold', 'guest starlite', 'guest tenning', 'together']);
  },

  async 'play: E by a toy starts it, and its game comes home to it'(page) {
    await home(page);
    await R(page, (r) => { r.pos.set(...r.toy('tv').stand); });
    await sim(page, 0.3);
    assert.match(await R(page, (r) => r.nameEl.textContent), /./);
    await press(page, 'KeyE'); await sim(page, 0.3);
    await press(page, 'KeyE'); // (the first game on the list: Sky Hop)
    assert.equal(await R(page, (r) => r.mode), 'imagine');
    assert.match(await R(page, (r) => r.sayEl.textContent), /./);
    await sim(page, 2.4);
    await at(page, 'PlatformerScene');
    await page.evaluate(() => window.game.goHub('platformer'));
    await at(page, 'RoomScene');
    const r = await R(page, (r) => ({ near: r.near?.id, sit: r.child.sitting, saved: r.save.played.tv }));
    assert.deepEqual(r, { near: 'tv', sit: true, saved: 1 });
    await sim(page, 1.2);
    assert.equal(await R(page, (r) => r.child.sitting), false, 'and gets up');
  },

  async 'menu: Esc opens and closes it; the games list walks there; sound, voice, and language'(page) {
    await home(page);
    await press(page, 'Escape');
    assert.equal(await R(page, (r) => r.mode), 'menu');
    assert(!(await R(page, (r, G) => !!G.pause)), 'only one menu');
    await sim(page, 0.3);
    await press(page, 'Escape');
    assert.equal(await R(page, (r) => r.mode), 'walk');
    await press(page, 'Escape'); await sim(page, 0.3);
    await press(page, 'KeyS'); await press(page, 'KeyE');
    assert.equal(await R(page, (r) => r.list.rows().length), 18);
    await sim(page, 0.3);
    await press(page, 'Escape'); await sim(page, 0.3);
    assert.equal(await R(page, (r) => r.list?.i), 1, 'back to the menu');
    const row = (re) => R(page, (r, G, re) => { r.list.i = r.list.rows().findIndex((x) => new RegExp(re).test(x.text)); r.renderList(); return r.list.i; }, re);
    const muted = await R(page, (r, G) => G.audio.muted);
    await row('Sound'); await press(page, 'KeyD');
    assert.equal(await R(page, (r, G) => G.audio.muted), !muted);
    await press(page, 'KeyD');
    await row('Language'); await press(page, 'KeyD');
    assert.match(await R(page, (r) => r.list.el.textContent), /Stua/);
    await press(page, 'KeyD');
    assert.match(await R(page, (r) => r.list.el.textContent), /The living room/);
    await row('Help me play'); await press(page, 'KeyE');
    assert(await R(page, (r, G) => !!G.assistMenu), 'Help me play is open');
    await R(page, (r, G) => { const m = G.assistMenu; m.close ? m.close() : m.onClose(); });
    await sim(page, 0.3);
    await R(page, (r) => { if (r.list) r.closeList(); r.openToys(); r.list.i = r.toys.findIndex((x) => x.id === 'cars'); });
    await sim(page, 0.3);
    await R(page, (r) => { r.launch = (go) => { window.__went = go; }; });
    await press(page, 'KeyE');
    await sim(page, 9);
    assert.deepEqual(await page.evaluate(() => window.__went), { guest: 'tenning' });
  },

  async 'television: two games of Couch\'s own, and nine classics played in the island\'s Game Hall'(page) {
    await home(page);
    await R(page, (r) => { r.pos.set(...r.toy('tv').stand); r.launch = (go) => { window.__went = go; }; });
    await sim(page, 0.3);
    await press(page, 'KeyE');
    assert.equal(await R(page, (r) => r.list.rows().length), 11);
    await sim(page, 0.3);
    await press(page, 'KeyE');
    await sim(page, 2.4);
    assert.equal((await page.evaluate(() => window.__went)).game, 'platformer');
    await R(page, (r, G) => { G.goHub(); });
    await at(page, 'RoomScene');
    await R(page, (r) => { r.pos.set(...r.toy('tv').stand); r.launch = (go) => { window.__went = go; }; });
    await sim(page, 1.2); // (the child gets up from the floor first)
    await press(page, 'KeyE');
    await sim(page, 0.3);
    await press(page, 'KeyS'); await press(page, 'KeyE');
    await sim(page, 2.4);
    const go = await page.evaluate(() => window.__went);
    assert(go.guest === 'island' && /^\w+$/.test(go.more.play), JSON.stringify(go));
    // and back from it (#solo) the child is by the television
    await R(page, (r, G) => { r.save.last = 'tv'; G.roster.save(); G.goHub(); });
    await at(page, 'RoomScene');
    assert.equal(await R(page, (r) => r.near?.id), 'tv');
  },

  async 'mirror: every name can be read, and the child is seen from the front while choosing'(page) {
    await home(page);
    for (const [w, h] of [[1280, 720], [1000, 750]]) { // a wide screen, and an old square one
      await page.setViewportSize({ width: w, height: h });
      await sim(page, 0.5);
      for (const n of await R(page, (r) => r.things.length).then((n) => Array.from({ length: n }, (_, i) => i))) {
        await R(page, (r, G, n) => { r.pos.set(...r.things[n].stand); }, n);
        await sim(page, 1.2);
        const b = await R(page, (r) => { const q = r.nameEl.getBoundingClientRect(); return [q.width, q.left, q.right, q.top, q.bottom]; });
        assert(b[0] > 40 && b[1] >= 0 && b[2] <= w && b[3] >= 0 && b[4] <= h, `name ${n} at ${w}x${h}: ${b}`);
      }
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await R(page, (r) => { r.use(r.things.at(-1)); });
    await sim(page, 1.5);
    const see = await R(page, (r) => {
      const v = r.camera.position.clone(), eyes = r.child.eyes.getWorldPosition(v.clone()), to = v.clone().sub(eyes).setY(0).normalize(), look = v.clone().set(0, 0, 1).applyQuaternion(r.child.eyes.getWorldQuaternion(r.camera.quaternion.clone())).setY(0).normalize();
      r.camera.updateMatrixWorld();
      const at = eyes.clone().project(r.camera), up = r.child.group.position.clone().project(r.camera), box = r.list.el.getBoundingClientRect();
      return { facing: to.dot(look), x: (at.x + 1) / 2 * innerWidth, tall: (at.y - up.y) / 2 * innerHeight, panel: box.left, top: box.top, bottom: box.bottom, glass: r.mirror.userData.live };
    });
    const least = await R(page, (r) => { // also while turning about, whatever is being chosen
      let least = 1;
      for (let i = 0; i < r.list.rows().length; i++) { r.list.i = i; for (let n = 0; n < 240; n++) { r.time += 1 / 30; r.pose(); least = Math.min(least, Math.cos(r.child.want - Math.atan2(r.camera.position.x - r.pos.x, r.camera.position.z - r.pos.y))); } }
      r.list.i = 0;
      return least;
    });
    assert(least > 0.75, `the face is always seen: ${least}`);
    assert(see.facing > 0.9, `looks at us: ${see.facing}`);
    assert(see.x > 100 && see.x < see.panel - 80 && see.tall > 250, `close, and clear of the list: ${JSON.stringify(see)}`);
    assert(see.top >= 0 && see.bottom <= 720, 'the whole list is on the screen');
    assert(see.glass, 'the mirror shows what happens');
    // everything there is to choose can be worn, both ways round, and has a name in both languages
    const bad = await page.evaluate(async () => {
      const r = window.game.current, out = [], { LISTS } = await import('/src/scenes/room/look.js'), { setLang, getLang } = await import('/src/core/i18n.js'), was = getLang();
      for (const lang of ['no', 'en']) {
        setLang(lang);
        r.list.rows().forEach((row, i) => {
          if (row.value === undefined) return;
          const seen = new Set();
          for (let n = 0; n < 20; n++) { const q = r.list.rows()[i]; if (/\./.test(q.text + q.value)) out.push(q.text + q.value); q.on(n < 16 ? 1 : -1); seen.add(JSON.stringify([r.prof.look, r.prof.hat, r.prof.colorIndex])); }
          if (seen.size < 5) out.push(`${i}: only ${seen.size}`);
        });
      }
      setLang(was);
      for (const [k, list] of Object.entries(LISTS)) for (let i = 0; i < list.length; i++) { r.prof.look = { [k]: i }; r.child.dress(r.prof); r.child.group.traverse((o) => { if (o.geometry && ![...o.geometry.attributes.position.array].every(Number.isFinite)) out.push(`${k} ${i}`); }); }
      return out;
    });
    assert.deepEqual(bad, []);
    await R(page, (r) => { r.list.i = r.list.rows().length - 2; r.renderList(); });
    await press(page, 'KeyE');
    assert.equal(await R(page, (r) => r.mode), 'menu', 'a surprise, and still choosing');
    assert.equal(await R(page, (r) => Object.keys(r.prof.look).length), 8);
  },

  async 'mirror and cat: the look is kept with the player, and the cat may be petted'(page) {
    await home(page);
    await R(page, (r) => r.openLook());
    await sim(page, 0.3);
    const before = await R(page, (r) => JSON.stringify([r.prof.look, r.prof.colorIndex]));
    await press(page, 'KeyD'); for (let i = 0; i < 6; i++) await press(page, 'KeyS'); // (from the animal down to the colour)
    await press(page, 'KeyA');
    const now = await page.evaluate(async () => { const P = await import('/src/core/profiles.js'); const p = P.getProfile(window.game.solo.profile.id); return { look: p.look, color: p.colorIndex, player: window.game.roster.players[0].colorIndex }; });
    assert(now.look && Number.isInteger(now.look.kind) && Number.isInteger(now.look.coat), 'saved');
    assert.notEqual(JSON.stringify([now.look, now.color]), before);
    assert.equal(now.color, 0); assert.equal(now.player, 0);
    await sim(page, 0.3); await press(page, 'Escape');
    assert.equal(await R(page, (r) => r.mode), 'walk');
    await R(page, (r) => r.use(r.things.find((o) => o.name === 'room.cat')));
    assert(await R(page, (r) => r.catPet > 0));
    await sim(page, 1);
    assert.equal(await R(page, (r) => r.mode), 'walk');
  },

  async 'won: a photo only for whole games won'(page) {
    await home(page, { guests: { lighthousecaves: ['crystal1', 'crystal2', 'beaten'], beanbrigade: ['isle1', 'beaten'], puddingisland: ['scene1', 'finished'], aquarium: ['tank'], foothold: ['campaign'], soulspire: ['first'], starlite: ['m1', 'm2'] } });
    assert.deepEqual(await R(page, (r) => r.toys.filter((x) => x.won).map((x) => x.id)), ['lighthouse', 'robots', 'moonbase']);
    assert.equal(await R(page, (r) => r.targets.length), 3);
  },

  async 'the time in moved games counts on the parents\' page'(page) {
    await home(page);
    const r = await page.evaluate(async () => {
      const G = window.game, id = G.solo.profile.id, d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem(`p.${id}.time.crystalcaves`, JSON.stringify({ v: 1, days: { [day]: 25 * 60, '2020-01-01': 9999 } }));
      localStorage.setItem(`p.${id}.time.aquarium`, '{ broken');
      G.openParentPage();
      const bar = [...document.querySelectorAll('.pg-bars div')].pop(), out = [bar.querySelector('b').textContent, bar.title];
      G.parentPage.close();
      return out;
    });
    assert(+r[0] >= 25 && +r[0] <= 27 && /Crystal Caves 25 min/.test(r[1]), JSON.stringify(r));
  },

  async 'mouse: a click on a toy walks there and plays'(page) {
    await home(page);
    const xy = await R(page, (r) => { const v = r.camera.position.clone(); const o = r.toy('rocket'); v.set(o.at[0], 0.9, o.at[2]); r.camera.updateMatrixWorld(); v.project(r.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
    await page.mouse.click(...xy);
    assert.equal(await R(page, (r) => r.auto?.o.id), 'rocket');
    await R(page, (r) => { r.launch = (go) => { window.__went = go; }; });
    await sim(page, 6);
    assert.deepEqual(await page.evaluate(() => window.__went), { guest: 'starhop' });
  },

  async 'back from a guest game (#solo): straight home, as that player'(page) {
    await home(page);
    await R(page, (r, G) => { r.save.last = 'moonbase'; G.roster.save(); location.hash = '#solo'; });
    await page.reload();
    await at(page, 'RoomScene');
    assert.deepEqual(await R(page, (r) => [r.prof.name, r.near?.id]), ['Tess', 'moonbase']);
  },
};

const only = process.argv.slice(2).join(' ');
const list = Object.entries(tests).filter(([n]) => n.includes(only));
let failed = 0, next = 0;
async function worker() { // three at a time: each opens its own browser
  while (next < list.length) {
    const [name, fn] = list[next++];
    const page = await open();
    try { await fn(page); assert.deepEqual(page.errors, [], 'console errors'); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', String(e && e.stack || e).split('\n').slice(0, 12).join('\n     ')); }
    await close(page);
  }
}
await Promise.all([worker(), worker(), worker()]);
console.log(`${list.length - failed}/${list.length} passed`);
process.exit(failed ? 1 : 0);
