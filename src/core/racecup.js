import { mapSize } from './splitscreen.js';
import { addStrings, t } from './i18n.js';
import { VotePicker } from './vote.js';

// A cup of three races, shared by Kart Party and Space Race: the vote, points after every race, the grid turned round
// (the leader starts at the back), the results, and the map with everybody on it.
//
// makeRaceCup({ list, game, course }) returns a mixin. The scene has: this[list] (racers with p, points, places, place,
// finished, finishTime, lap), loadTrack(no), trackNo, lineUp(), pts, laps, and mapSpot(racer) => [x, z].

addStrings({
  en: {
    'kc.what': 'What do you race?', 'kc.cup': 'The whole cup', 'kc.race': 'Race {n}/3', 'kc.after': 'After {n} of 3', 'kc.sub': 'Points: 10, 7, 5, 3, 2, and 1', 'kc.pts': '{n} points', 'kc.places': 'Places: {a}',
    'kc.r0': 'Rusty', 'kc.r1': 'Pip', 'kc.r2': 'Mog', 'kc.r3': 'Dot', 'kc.r4': 'Biscuit',
  },
  no: {
    'kc.what': 'Hva skal dere kjøre?', 'kc.cup': 'Hele cupen', 'kc.race': 'Løp {n}/3', 'kc.after': 'Etter {n} av 3', 'kc.sub': 'Poeng: 10, 7, 5, 3, 2 og 1', 'kc.pts': '{n} poeng', 'kc.places': 'Plasser: {a}',
    'kc.r0': 'Rusten', 'kc.r1': 'Pip', 'kc.r2': 'Mons', 'kc.r3': 'Prikk', 'kc.r4': 'Kjeks',
  },
});

const POINTS = [10, 7, 5, 3, 2, 1];
export const RIVAL_SKILL = [0.92, 0.7, 0.5, 0.3, 0.12];

export const makeRaceCup = ({ list, game, course, win }) => ({
  voteTrack(go) {
    this.state = 'vote';
    this.picker = new VotePicker(this, {
      title: () => t(game),
      vote: { question: () => t('kc.what'), def: 'cup', options: [{ value: 'cup', label: () => t('kc.cup') }, ...[0, 1, 2].map((i) => ({ value: i, label: () => t(`${course}.${i}`) }))] },
      onDone: (v) => { this.picker = null; this.state = 'intro'; this.setCup(v); go(); },
    });
  },

  setCup(v) {
    this.choice = v;
    this.list = v === 'cup' ? [0, 1, 2] : [v];
    this.leg = 0;
    if (this.list[0] !== this.trackNo) { this.loadTrack(this.list[0]); this.lineUp(); }
  },

  /** The order on the grid, front first: fewest points in front, and players before rivals. */
  gridOrder() {
    return [...this[list]].sort((a, b) => a.points - b.points || (a.p.bot ? 1 : 0) - (b.p.bot ? 1 : 0));
  },

  /** Points after a race. True if the cup goes on to the next track. */
  raceOver(ranked) {
    ranked.forEach((k, i) => { k.points += POINTS[i] || 0; k.places.push(i + 1); });
    this.leg++;
    if (this.leg >= this.list.length) return false;
    this.state = 'between';
    const order = [...this[list]].sort((a, b) => b.points - a.points);
    this.game.ui.banner(t('kc.after', { n: this.leg }), order.map((k) => `${k.p.name} ${k.points}`).join(' · '), 2800);
    this.game.audio.play('fanfare');
    this.later(3.2, () => {
      if (this.state !== 'between') return;
      this.game.ui.wipe(() => {
        if (this.state !== 'between' || this.game.current !== this) return;
        this.loadTrack(this.list[this.leg]);
        this.lineUp();
        this.game.ui.banner(t('kc.race', { n: this.leg + 1 }), t(`${course}.${this.trackNo}`), 1600);
        this.later(2, async () => { await this.game.ui.countdown(this.game.audio, 500); if (this.game.current === this && this.state === 'between') this.state = 'play'; });
      });
    });
    return true;
  },

  cupResult() {
    const ranked = [...this[list]].sort((a, b) => b.points - a.points || a.place - b.place), top = ranked[0], whole = this.list.length > 1;
    return {
      title: t(whole ? win : 'kart.winsRace', { name: top.p.name }),
      subtitle: whole ? t('kc.sub') : t(`${course}.${this.trackNo}`),
      rows: ranked.map((k, i) => ({
        css: k.p.css, name: k.p.name, crown: i === 0, value: whole ? t('kc.pts', { n: k.points }) : t(`ord.${i}`),
        detail: whole ? t('kc.places', { a: k.places.join(', ') }) : k.finished ? `${k.finishTime.toFixed(1)} s` : t('kart.lapShort', { n: Math.max(1, Math.min(this.laps, k.lap)) }),
      })),
      stars: top.p.bot ? 2 : whole ? 5 : 3, won: !top.p.bot,
    };
  },

  // ---------- the map ----------

  drawMap() {
    this.map ??= this.game.ui.label('kart-map');
    const xs = this.pts.map((p) => p.x), zs = this.pts.map((p) => p.z), span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)), u = span / 160, m = 12 * u, x0 = Math.min(...xs) - m, z0 = Math.min(...zs) - m, w = Math.max(...xs) + m - x0, h = Math.max(...zs) + m - z0;
    const d = this.pts.filter((_, i) => i % 9 === 0).map((p, i) => `${i ? 'L' : 'M'}${(p.x - x0).toFixed(0)} ${(p.z - z0).toFixed(0)}`).join('') + 'Z', a = this.pts[0], b = this.pts[1], l = Math.hypot(b.x - a.x, b.z - a.z), sx = (-(b.z - a.z) / l) * 9 * u, sz = ((b.x - a.x) / l) * 9 * u;
    this.map.innerHTML = `<svg viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}"><path d="${d}" fill="none" stroke="#2b2640" stroke-width="${13 * u}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${7 * u}" stroke-linejoin="round"/><path d="M${a.x - x0 - sx} ${a.z - z0 - sz}L${a.x - x0 + sx} ${a.z - z0 + sz}" stroke="#ff5d73" stroke-width="${5 * u}"/>${[...this[list]].reverse().map((k) => `<circle r="${(k.p.bot ? 6.5 : 9) * u}" fill="${k.p.css}" stroke="#2b2640" stroke-width="${2.5 * u}"/>`).join('')}</svg>`;
    this.mapDots = [...this.map.querySelectorAll('circle')].reverse();
    this.mapAt = { x0, z0 };
  },

  updateMap() {
    if (!this.map) return;
    const n = this.players.length, H = window.innerHeight, size = mapSize();
    this[list].forEach((k, i) => { const [x, z] = this.mapSpot(k); this.mapDots[i]?.setAttribute('transform', `translate(${(x - this.mapAt.x0).toFixed(1)} ${(z - this.mapAt.z0).toFixed(1)})`); });
    this.map.style.width = this.map.style.height = `${size}px`;
    this.map.style.transform = n === 1 ? `translate(${window.innerWidth - size - 12}px, ${H - size - 12}px)` : `translate(${n === 2 ? window.innerWidth - size - 150 : window.innerWidth / 2 - size / 2}px, ${H / 2 - size / 2}px)`;
    this.map.style.display = this.state === 'results' || this.state === 'vote' ? 'none' : '';
  },
});
