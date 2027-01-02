import { ROUNDS } from '../party.js';
import { PLACES } from '../ball/places.js';

// One game night, from the first box to the crown: what has been played, who has how many points, and what may be drawn.
// No drawing and no input here (night.js). The game keeps it (game.night) while the games themselves are on.

/** How long a night may be: games before the Cake Dash, and how many of them may be big ones. */
export const LENGTHS = { short: { games: 4, big: 0 }, normal: { games: 6, big: 2 }, long: { games: 9, big: 4 } };

const TOGETHER = ['keepy', 'tower', 'paintnum']; // rounds that everybody plays for one score: on the shelf, not on a game night
const any = (list) => list[Math.floor(Math.random() * list.length)];
const TRACK = () => any([0, 1, 2]);
/** The big games that have a winner. opts: what the players would otherwise vote on. team: two sides. */
export const BIG = {
  kart: { opts: () => ({ track: TRACK(), laps: 2 }) },
  space: { opts: () => ({ track: TRACK(), laps: 2 }) },
  runner: { opts: () => ({ course: TRACK() }) },
  slalom: {},
  golf: { opts: () => ({ course: 'short' }) },
  brawl: { opts: () => ({ mode: 'all', stage: any(['meadow', 'rocks', 'ship']) }) },
  spacefall: { opts: () => ({ mode: 'versus', map: any(['hub', 'grove', 'cargo']), rounds: 3 }) },
  dogfight: { opts: () => ({ mode: 'ffa', length: 90 }) },
  paint: { opts: () => ({ grumbles: 0 }) },
  hideseek: {},
  duckhunt: { opts: () => ({ mode: 'A', rules: 'versus' }) },
  football: { team: true, opts: () => ({ length: 90, place: any(PLACES.ball) }) },
  hockey: { team: true, opts: () => ({ length: 90, place: any(PLACES.hockey) }) },
  moving: { team: true, opts: () => ({ length: 90, street: any(['garden', 'canal', 'snow']) }) },
  snowball: { team: true, opts: () => ({ mode: any(['targets', 'koth']), map: any(['meadow', 'creek', 'peaks']), length: 90 }) },
  splash: { team: true, opts: () => ({ island: any(['cookie', 'towers', 'donuts']) }) },
};

const PLACE = [4, 3, 2, 1, 1, 1]; // points for first, second, ...; a big game or the golden one counts twice
const SIDES = { won: 4, draw: 2, lost: 1 };

/**
 * Who came where in a game's result rows: rows are best first, a crown is a first place, and equal values share a place.
 * A row may say so itself (place).
 */
export function places(rows) {
  const crowns = rows.some((r) => r.crown), out = [];
  rows.forEach((r, i) => {
    const q = rows[i - 1];
    if (r.place) out.push(r.place);
    else if (crowns && r.crown) out.push(1);
    else if (q && !q.crown && String(q.value) === String(r.value)) out.push(out[i - 1]);
    else out.push(i + 1);
  });
  return out;
}

export class Series {
  constructor(length, players) {
    this.length = length;
    this.games = LENGTHS[length].games;
    this.done = 0; // games played so far
    this.big = 0;
    this.card = null; // what is being played: { key, round?, opts, big, finale? }
    this.points = new Map(); this.wins = new Map(); this.picks = new Map(); // (by player: the roster's own objects stay the same all night)
    this.last = null; // what the last game gave: Map of player -> { place, points }
    this.seen = new Set();
    this.log = []; // [{ key, round, won: [players] }]
    this.sync(players);
  }

  get golden() { return this.done === this.games - 1; }
  get over() { return this.done >= this.games; }

  /** Somebody sat down in the middle of it: they start with what the last one has. Whoever left is forgotten. */
  sync(players) {
    const low = this.points.size ? Math.min(...this.points.values()) : 0;
    for (const p of players) if (!this.points.has(p)) { this.points.set(p, low); this.wins.set(p, 0); this.picks.set(p, 0); }
    for (const p of [...this.points.keys()]) if (!players.includes(p)) for (const m of [this.points, this.wins, this.picks]) m.delete(p);
  }

  get players() { return [...this.points.keys()]; }
  /** Best first. */
  get ranked() { return this.players.sort((a, b) => this.points.get(b) - this.points.get(a) || this.wins.get(b) - this.wins.get(a)); }

  /** Who chooses the next one: last place, and of several in last place the one who has chosen least. */
  get chooser() { return this.players.sort((a, b) => this.points.get(a) - this.points.get(b) || this.picks.get(a) - this.picks.get(b))[0]; }

  /** Three boxes on the table: never one that has been played tonight, and not more big ones than the night has time for. */
  draw() {
    const fresh = (list) => { const left = list.filter((k) => !this.seen.has(k)); return (left.length > 2 ? left : list).map((k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
    const small = fresh(ROUNDS.map((R) => R.key).filter((k) => !TOGETHER.includes(k))).map((k) => ({ key: 'party', round: k, opts: { rounds: [k] } }));
    const room = this.big < LENGTHS[this.length].big && !this.golden;
    const big = room ? fresh(Object.keys(BIG)).slice(0, 1).map((k) => ({ key: k, big: true, team: !!BIG[k].team, opts: BIG[k].opts?.() || {} })) : [];
    this.offer = [...small.slice(0, 3 - big.length), ...big];
    return this.offer;
  }

  /** The box that was chosen is opened. */
  take(card) {
    this.picks.set(this.chooser, this.picks.get(this.chooser) + 1);
    this.card = { ...card, golden: this.golden };
    return this.card;
  }

  finale() {
    this.card = { key: 'party', round: 'finale', finale: true, opts: { rounds: ['finale'] } };
    return this.card;
  }

  /** A game is over (MiniGame.finish): its rows give the places, and the places give the points. */
  report(scene, rows) {
    const c = this.card;
    if (!c || c.key !== scene.key || this.last) return;
    const at = places(rows), side = rows.some((r) => r.crown), k = (c.big ? 2 : 1) * (c.golden ? 2 : 1);
    this.last = new Map();
    for (const p of this.players) {
      const i = rows.findIndex((r) => r.css === p.css);
      if (i < 0) { this.last.set(p, { place: 0, points: 0 }); continue; }
      const won = c.team ? !!rows[i].crown : at[i] === 1;
      const n = c.finale ? 0 : (c.team ? (side ? (won ? SIDES.won : SIDES.lost) : SIDES.draw) : PLACE[Math.min(at[i], PLACE.length) - 1]) * k;
      this.last.set(p, { place: c.team && !won ? 2 : at[i], points: n, won });
      if (won && !c.finale) this.wins.set(p, this.wins.get(p) + 1);
    }
  }

  /** Back on the couch: the points are counted. A game that was left early gives none, and is not one of the night's games. */
  count() {
    const c = this.card, L = this.last;
    this.card = this.last = null;
    if (!c || !L) return null;
    if (c.finale) return { card: c, got: L, champion: [...L].find(([, r]) => r.place === 1)?.[0] || null };
    for (const [p, r] of L) if (this.points.has(p)) this.points.set(p, this.points.get(p) + r.points);
    this.seen.add(c.round || c.key);
    this.done++;
    if (c.big) this.big++;
    this.log.push({ key: c.key, round: c.round, won: [...L].filter(([, r]) => r.won).map(([p]) => p) });
    return { card: c, got: L };
  }
}
