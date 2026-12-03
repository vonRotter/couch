// The owner's standing rule on the island: no invisible walls. The edge audit (edges.mjs) walks round every obstacle
// of the solo island and Shell Isle and looks at it from just outside: wherever the bean stops, something it can see
// stops it (within GAP m). On a new island (things still shut: the rockfall, the café) and with everything open.
// The water's edge stays as it is (the owner's call); terrain walls are the terrain itself.
import { open, close, startIsland, at, test, assert, done } from '../lively/helper.mjs';
import { audit, GAP } from './edges.mjs';

for (const [name, save] of [['a new island', null], ['everything open', `(S) => { Object.assign(S.unlocks, { bridge: true, mine: true, burrow: true }); S.cafe.repaired = true; }`]]) {
  await test(`no invisible stops on the island: ${name} (a stop with nothing in view within ${GAP} m)`, async () => {
    const page = await open();
    await startIsland(page, { time: at(2026, 7, 10, 12), save });
    const list = await audit(page, { detail: true });
    await close(page);
    assert(list.length === 0, `${list.length} obstacles with invisible stops: ${list.map((o) => JSON.stringify({ at: o.at, size: o.size, bads: o.bads })).join('; ')}`);
  });
}
done();
