import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { VotePicker } from '../../core/vote.js';
import { makeCloud, makeRock, seeded } from '../../core/world.js';
import { shakeScale } from '../../core/assist.js';
import { ING } from './data.js';
import { H, sph, cyl, rbox, mesh } from './models.js';

// Cook-Off's Food Tour: three restaurants in a row (the garden, a ship at sea with waves and a thieving gull, and a space
// station with moving floors). One star is needed to travel on. Also what free play adds to the kitchen: throwing (C),
// golden guests in a hurry, and a streak for serving without letting anyone leave. The story's kitchen has none of it.

addStrings({
  en: {
    'cook.which': 'What are we cooking?', 'cook.quick': 'One kitchen', 'cook.tour': 'The Food Tour',
    'cook.stop.0': 'The Garden Kitchen', 'cook.stop.1': 'The Rolling Ship', 'cook.stop.2': 'The Space Station',
    'cook.twist.0': '[C] throws food to a board, a pan, a plate, or a friend. Golden guests pay double, but are in a hurry.',
    'cook.twist.1': 'Big waves push you sideways. And watch out for the gull: it takes food that is left lying about!',
    'cook.twist.2': 'The floor moves along the walls, and now and then it turns around. Throws fly farther here.',
    'cook.stopOf': 'Stop {n} of 3', 'cook.need': 'One star ({n} coins) to travel on',
    'cook.wave': 'Big wave!', 'cook.gull': 'The gull took it!', 'cook.shoo': 'Shoo!', 'cook.belts': 'The floor turns around!',
    'cook.streak': '{n} in a row', 'cook.gold': 'A golden guest!', 'cook.hint.throwPlate': 'Plates are not for throwing', 'cook.hint.noThrow': 'Nothing to throw it to that way',
    'cook.travel': '[A]: travel on to {x}', 'cook.tourSub': '{n} stars on the tour · {c} coins', 'cook.tourDone': 'The Food Tour is complete!', 'cook.tourEnd': 'The tour ends at {x}',
  },
  no: {
    'cook.which': 'Hva skal vi lage?', 'cook.quick': 'Ett kjøkken', 'cook.tour': 'Matturneen',
    'cook.stop.0': 'Hagekjøkkenet', 'cook.stop.1': 'Det gyngende skipet', 'cook.stop.2': 'Romstasjonen',
    'cook.twist.0': '[C] kaster mat til en fjøl, ei panne, en tallerken eller en venn. Gullgjester betaler dobbelt, men har dårlig tid.',
    'cook.twist.1': 'Store bølger dytter dere sidelengs. Og pass på måken: Den tar mat som ligger og slenger!',
    'cook.twist.2': 'Gulvet beveger seg langs veggene, og av og til snur det. Kast går lenger her.',
    'cook.stopOf': 'Stopp {n} av 3', 'cook.need': 'Én stjerne ({n} mynter) for å reise videre',
    'cook.wave': 'Stor bølge!', 'cook.gull': 'Måken tok den!', 'cook.shoo': 'Husj!', 'cook.belts': 'Gulvet snur!',
    'cook.streak': '{n} på rad', 'cook.gold': 'En gullgjest!', 'cook.hint.throwPlate': 'Tallerkener skal ikke kastes', 'cook.hint.noThrow': 'Det er ikke noe å kaste til den veien',
    'cook.travel': '[A]: reis videre til {x}', 'cook.tourSub': '{n} stjerner på turneen · {c} mynter', 'cook.tourDone': 'Matturneen er fullført!', 'cook.tourEnd': 'Turneen slutter ved {x}',
  },
});

export const STOPS = [
  { key: 'garden', time: 150 },
  { key: 'ship', time: 150, sky: ['#7fd0ff', '#fff0cf'], theme: { back: 0x3f8fc9, front: 0xff7f6b, left: 0xffd27a, right: 0x9ff0c8, island: 0xffb36b, floor: ['#c98f5a', '#d9a26c'], wall: 0xfff3dc, band: 0xff5d73 } },
  { key: 'space', time: 150, sky: ['#120f2e', '#4a2f7a'], theme: { back: 0x6f7be8, front: 0x4cc9f0, left: 0xb08bff, right: 0x3ddc97, island: 0xff8fc8, floor: ['#c5cbe6', '#dfe4f5'], wall: 0xc9d0ee, band: 0x9b5de5 } },
];
const WAVE_EVERY = 17, GULL_EVERY = 15, BELT = 2.1, FLIP_EVERY = 22;
const clamp = THREE.MathUtils.clamp;

export const Tour = {
  voteKitchen(opts) {
    this.state = 'vote';
    this.camera.position.set(0, 8, 14);
    this.camera.lookAt(0, 0, 0);
    this.picker = new VotePicker(this, {
      title: () => t('game.cook'),
      vote: { question: () => t('cook.which'), def: 'tour', options: [{ value: 'quick', label: () => t('cook.quick') }, { value: 'tour', label: () => t('cook.tour') }] },
      onDone: (v) => { this.picker = null; this.open(v === 'tour' ? { ...opts, tour: { i: 0, coins: 0, served: 0, stars: [] } } : opts); },
    });
  },

  // ---------- throwing ----------

  /** Would this station take the item if it landed there? */
  takes(st, it) {
    const plate = st.item?.kind === 'plate' && this.fits(st.item, `${it.kind}:${it.state}`);
    if (st.type === 'counter' || st.type === 'board') return !st.item || plate;
    if (st.type === 'pan') { const f = ING[it.kind].fry; return !st.item && !!f && it.state !== 'fried' && this.friesToday(it.kind) && !(f === 'chopped' && it.state === 'raw'); }
    if (st.type === 'pot') return it.state === 'chopped' && st.pot.count < 3 && (!st.pot.kind || st.pot.kind === it.kind) && this.menu.some((d) => d.soup === it.kind);
    return false;
  },

  /** What a throw would go to: the best station or friend in the way the player faces. */
  throwTarget(e) {
    const it = e.held;
    if (!it || it.kind === 'plate') return null;
    const range = this.stop?.key === 'space' ? 14 : 8.6;
    let best = null;
    const look = (x, z, bonus, what) => {
      const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), a = Math.acos(clamp((dx * e.fx + dz * e.fz) / (d || 1), -1, 1));
      if (d < 1.9 || d > range || a > 0.45) return;
      const w = d * 0.25 + a * 5 - bonus;
      if (!best || w < best.w) best = { w, x, z, d, ...what };
    };
    for (const st of this.stations) if (this.takes(st, it)) look(st.x, st.z, st.type === 'pot' || st.type === 'pan' || st.item ? 2 : st.type === 'board' && it.state === 'raw' && ING[it.kind].chop ? 1.6 : 0, { st });
    for (const o of this.ents) if (o !== e && !o.held) look(o.x, o.z, 1.8, { to: o });
    return best;
  },

  throwItem(e) {
    if (e.held.kind === 'plate') { this.hint(e, 'cook.hint.throwPlate'); return; }
    const g = this.throwTarget(e);
    if (!g) { this.hint(e, 'cook.hint.noThrow'); return; }
    const it = e.held;
    this.drop(it);
    e.held = null;
    e.ch.squash(1.25);
    this.scene.add(it.mesh);
    it.mesh.scale.setScalar(1);
    this.flying.push({ it, e, g, t: 0, dur: 0.28 + g.d * 0.055, x: e.x, z: e.z });
    this.game.audio.play('whoosh');
  },

  updateThrows(dt) {
    for (const f of this.flying) {
      f.t += dt / f.dur;
      const k = Math.min(1, f.t), to = f.g.to, tx = to ? to.x : f.g.x, tz = to ? to.z : f.g.z;
      f.it.mesh.position.set(f.x + (tx - f.x) * k, 1.5 + (H - 1.4) * k * (to ? 0 : 1) + Math.sin(k * Math.PI) * (0.7 + f.g.d * 0.12), f.z + (tz - f.z) * k);
      f.it.mesh.rotation.y += dt * 9;
      if (k < 1) continue;
      f.done = true;
      f.it.mesh.rotation.y = 0;
      this.scene.remove(f.it.mesh);
      if (to && !to.held) { this.give(to, f.it); this.game.audio.play('pop'); continue; }
      if (!to && this.takes(f.g.st, f.it)) {
        // it lands as if the thrower had put it there
        const keep = f.e.held;
        f.e.held = f.it;
        this.interact(f.e, f.g.st);
        const left = f.e.held === f.it;
        f.e.held = keep;
        if (!left) continue;
      }
      this.puffs.burst(new THREE.Vector3(tx, H + 0.2, tz), ING[f.it.kind].color, { count: 12, size: 0.2, speed: 3, up: 3, life: 0.6 });
      this.game.audio.play('splat');
    }
    this.flying = this.flying.filter((f) => !f.done);
  },

  /** A small target over what a throw would hit, in the player's color. */
  updateAimMark(e) {
    if (!e.mark) { e.mark = new THREE.Mesh(sharedGeo('ck-mark', () => new THREE.RingGeometry(0.2, 0.32, 20).rotateX(-Math.PI / 2)), basic(e.p.color, { transparent: true, opacity: 0.8 })); this.scene.add(e.mark); }
    const g = this.extras && this.state === 'play' && e.held && !(e.target && Math.hypot(e.target.x - e.x, e.target.z - e.z) < 1.3) ? this.throwTarget(e) : null;
    e.mark.visible = !!g;
    if (g) { e.mark.position.set(g.x, g.to ? 2.1 : H + 0.35, g.z); e.mark.scale.setScalar(1 + Math.sin(this.time * 7) * 0.12); }
  },

  // ---------- the stops ----------

  dressStop(kw, kd) {
    const s = this.scene, rand = seeded(this.seed + 5), sun = this.lights;
    if (this.stop.key === 'ship') {
      const sea = new THREE.Mesh(new THREE.CircleGeometry(90, 40).rotateX(-Math.PI / 2), toon(0x3fb0e0));
      sea.position.y = -1.6;
      s.add(sea);
      this.waves = Array.from({ length: 26 }, (_, i) => { const m = mesh(sharedGeo('ck-wave', () => new THREE.TorusGeometry(0.9, 0.12, 6, 16, Math.PI)), toon(0xbdeaff), -24 + rand() * 48, -1.55, -kd / 2 - 9 + ((i * 7) % 26)); m.scale.set(1.4, 0.35, 1); s.add(m); return m; });
      const hull = mesh(rbox('ck-hull', 1, 1.7, 1, 0.3), toon(0x9a5a36), 0, -1.1, 0.4);
      hull.scale.set(kw + 3.2, 1, kd + 3);
      s.add(hull);
      for (const x of [-1, 1]) for (let i = 0; i < 5; i++) s.add(mesh(cyl('ck-post2', 0.09, 0.09, 0.8, 8), toon(0xfff3dc), x * (kw / 2 + 1.2), 0.1, -kd / 2 + 0.4 + (i / 4) * (kd + 0.6)));
      const mast = mesh(cyl('ck-mast', 0.16, 0.22, 8, 12), toon(0xa0704a), -kw * 0.32, 4, -kd / 2 - 1.2), sail = mesh(new THREE.PlaneGeometry(4.6, 3.2, 6, 4), new THREE.MeshToonMaterial({ color: 0xfff8ea, gradientMap: toon(0xffffff).gradientMap, side: THREE.DoubleSide }), 0.6, 1.6, 0.4);
      const band = mesh(new THREE.PlaneGeometry(4.6, 0.7), new THREE.MeshToonMaterial({ color: 0xff5d73, gradientMap: toon(0xffffff).gradientMap, side: THREE.DoubleSide }), 0.6, 1.6, 0.43);
      mast.add(sail, band);
      s.add(mast);
      for (let i = 0; i < 7; i++) { const c = makeCloud(rand, 1.4 + rand()); c.position.set(-22 + i * 7.4, 3 + rand() * 4, -20 - rand() * 8); s.add(c); }
      this.gull = this.makeGull();
      this.gullT = GULL_EVERY * 0.8;
      this.waveT = WAVE_EVERY * 0.7;
      return true;
    }
    if (this.stop.key === 'space') {
      sun.hemi.intensity = 1.25;
      sun.hemi.groundColor.set(0x8a7ae0);
      const star = sharedGeo('ck-star', () => new THREE.SphereGeometry(0.09, 6, 5));
      const stars = new THREE.InstancedMesh(star, basic(0xffffff), 220), m = new THREE.Matrix4();
      for (let i = 0; i < 220; i++) { const q = 0.6 + rand() * 1.4; stars.setMatrixAt(i, m.makeScale(q, q, q).setPosition(-34 + rand() * 68, -14 + rand() * 6, -34 + rand() * 52)); }
      s.add(stars);
      const planet = mesh(sph(4.6, 30, 20), toon(0xff9f6b), kw / 2 + 9, -9, -kd / 2 - 9), ring = mesh(new THREE.TorusGeometry(6.6, 0.5, 6, 50), toon(0xffe08a), 0, 0, 0);
      ring.scale.z = 0.15; ring.rotation.set(1.25, 0.3, 0);
      planet.add(ring);
      s.add(planet, mesh(sph(2.1, 24, 16), toon(0x6fe0d0), -kw / 2 - 9, -8, -kd / 2 - 2));
      for (let i = 0; i < 9; i++) { const r = makeRock(rand, 0.7 + rand()); r.position.set((i % 2 ? 1 : -1) * (kw / 2 + 5 + rand() * 9), -5 - rand() * 4, -8 + rand() * 18); s.add(r); }
      const rim = mesh(rbox('ck-rim', 1, 0.6, 1, 0.28), toon(0x7a86c9), 0, -0.55, 0);
      rim.scale.set(kw + 3, 1, kd + 3);
      s.add(rim);
      for (let i = 0; i < 12; i++) { const a = i / 12, lamp = mesh(sph(0.16, 10, 8), basic([0x4cffd2, 0xffd23f, 0xff6fae][i % 3]), (a - 0.5) * (kw + 2.4), -0.3, kd / 2 + 1.5); s.add(lamp); }
      // arrows on the floor along the walls
      this.belt = 1;
      this.flipT = FLIP_EVERY;
      this.arrows = [];
      const geo = sharedGeo('ck-arrow', () => { const p = new THREE.Shape(); p.moveTo(-0.18, 0.4); p.lineTo(0.02, 0.4); p.lineTo(0.3, 0); p.lineTo(0.02, -0.4); p.lineTo(-0.18, -0.4); p.lineTo(0.08, 0); p.closePath(); return new THREE.ShapeGeometry(p).rotateX(-Math.PI / 2); });
      for (const r of [1, this.D - 2]) for (let c = 1; c < this.W - 1; c++) if (!this.grid[r][c]) {
        const pad = mesh(new THREE.PlaneGeometry(1.36, 1.2).rotateX(-Math.PI / 2), toon(0x8f9bd6), this.cx(c), 0.008, this.cz(r)), a = new THREE.Mesh(geo, basic(0x4cffd2));
        s.add(pad, a);
        this.arrows.push({ a, x: this.cx(c), z: this.cz(r), way: r === 1 ? 1 : -1 });
      }
      return true;
    }
    return false;
  },

  makeGull() {
    const g = new THREE.Group(), body = mesh(sph(0.34, 16, 12), toon(COLORS.white), 0, 0, 0);
    body.scale.set(0.85, 0.75, 1.35);
    const beak = mesh(sharedGeo('ck-beak', () => new THREE.ConeGeometry(0.09, 0.34, 10).rotateX(Math.PI / 2)), toon(0xffa62b), 0, 0.2, 0.72);
    g.add(body, mesh(sph(0.23, 14, 10), toon(COLORS.white), 0, 0.24, 0.42), beak);
    for (const x of [-1, 1]) {
      g.add(mesh(sph(0.04, 8, 6), toon(COLORS.ink), x * 0.13, 0.3, 0.59));
      const w = new THREE.Group(), wing = mesh(rbox('ck-wing', 1.0, 0.07, 0.42, 0.03), toon(0xdfe6ee), x * 0.55, 0, 0), tip = mesh(rbox('ck-wingtip', 0.28, 0.06, 0.34, 0.03), toon(0x5a6478), x * 1.1, 0, 0);
      w.add(wing, tip);
      w.position.set(x * 0.2, 0.08, 0);
      g.add(w);
      (g.userData.wings ||= []).push([w, x]);
    }
    g.visible = false;
    this.gullShadow = new THREE.Mesh(sharedGeo('ck-gsh', () => new THREE.CircleGeometry(0.6, 20).rotateX(-Math.PI / 2)), basic(COLORS.ink, { transparent: true, opacity: 0.25 }));
    this.gullShadow.visible = false;
    this.scene.add(g, this.gullShadow);
    return g;
  },

  updateStop(dt) {
    const key = this.stop?.key;
    if (key === 'ship') {
      // The ship rolls all the time; a big wave is announced, and then pushes everyone to one side.
      this.waveT -= dt;
      if (this.waveT < 1.3 && !this.warned) { this.warned = true; this.waveSide = Math.random() < 0.5 ? -1 : 1; this.game.ui.toast(t('cook.wave'), 1300); this.game.audio.play('whoosh'); }
      const k = this.waveT < 0 ? Math.sin(Math.min(1, -this.waveT / 1.8) * Math.PI) : 0;
      this.push = k * (this.waveSide || 1) * 3.4;
      if (this.waveT < -1.8) { this.waveT = WAVE_EVERY * (0.8 + Math.random() * 0.4); this.warned = false; }
      this.roll = (Math.sin(this.time * 0.9) * 0.012 + k * (this.waveSide || 1) * 0.055) * shakeScale();
      this.camera.rotation.z = this.roll;
      this.waves.forEach((m, i) => { m.position.y = -1.6 + Math.sin(this.time * 1.4 + i) * 0.12; m.position.x += dt * 0.5; if (m.position.x > 26) m.position.x = -26; });
      this.updateGull(dt);
    } else if (key === 'space') {
      this.flipT -= dt;
      if (this.flipT < 1.4 && !this.warned) { this.warned = true; this.game.ui.toast(t('cook.belts'), 1400); this.game.audio.play('beep'); }
      if (this.flipT <= 0) { this.flipT = FLIP_EVERY; this.warned = false; this.belt *= -1; this.game.audio.play('go'); }
      const blink = this.flipT < 1.4 && Math.floor(this.time * 5) % 2 === 0;
      for (const o of this.arrows) { const d = o.way * this.belt; o.a.visible = !blink; o.a.position.set(o.x + (((this.time * 0.9) % 1) - 0.5) * 0.55 * d, 0.02, o.z); o.a.rotation.y = d > 0 ? 0 : Math.PI; }
    }
  },

  /** How the floor moves a player here: the ship's roll, or the station's belts. */
  floorPush(e) {
    if (this.stop?.key === 'ship') return this.push || 0;
    if (this.stop?.key !== 'space') return 0;
    const { r, c } = this.cellAt(e.x, e.z);
    return c < 1 || c > this.W - 2 ? 0 : r === 1 ? BELT * this.belt : r === this.D - 2 ? -BELT * this.belt : 0;
  },

  /** The gull goes for food that lies loose on a counter, unless someone is close enough to chase it off. */
  updateGull(dt) {
    const g = this.gull, loose = () => this.stations.filter((st) => (st.type === 'counter' || st.type === 'board') && st.item && st.item.kind !== 'plate' && !st.chopping);
    for (const [w, x] of g.userData.wings) w.rotation.z = Math.sin(this.time * 11) * 0.5 * x;
    if (!this.gullGo) {
      this.gullT -= dt;
      if (this.gullT > 0) return;
      const all = loose();
      if (!all.length) { this.gullT = 1; return; }
      const st = all[Math.floor(Math.random() * all.length)], side = st.x > 0 ? 1 : -1;
      this.gullGo = { st, item: st.item, t: 0, from: new THREE.Vector3(side * 14, 7, -6), away: false };
      this.game.audio.play('emoteLaugh');
      return;
    }
    const q = this.gullGo, at = new THREE.Vector3(q.st.x, H + 0.55, q.st.z);
    q.t += dt;
    g.visible = this.gullShadow.visible = true;
    if (!q.away) {
      const k = Math.min(1, q.t / 3.2), e = k * k * (3 - 2 * k);
      g.position.lerpVectors(q.from, at, e);
      g.position.y += Math.sin(k * Math.PI) * 1.2;
      if (q.st.item !== q.item) q.away = 'gone'; // somebody took it first
      else if (k > 0.55 && this.ents.some((p) => Math.hypot(p.x - q.st.x, p.z - q.st.z) < 1.9)) { q.away = 'shoo'; this.floatText(t('cook.shoo'), at); this.game.audio.play('boing'); this.puffs.burst(g.position.clone(), COLORS.white, { count: 14, size: 0.2, speed: 3, life: 0.8 }); } else if (k >= 1) {
        q.away = 'took';
        q.st.item = null;
        q.item.mesh.parent?.remove(q.item.mesh);
        q.item.mesh.position.set(0, -0.35, 0.5);
        g.add(q.item.mesh);
        this.game.ui.toast(t('cook.gull'), 1600);
        this.game.audio.play('dizzy');
      }
      if (q.away) { q.t = 0; q.from.copy(g.position); }
    } else {
      const k = q.t / 1.7;
      g.position.set(q.from.x + k * 15 * (q.from.x > 0 ? 1 : -1), q.from.y + k * 7, q.from.z - k * 6);
      if (k >= 1) { if (q.away === 'took') g.remove(q.item.mesh); g.visible = this.gullShadow.visible = false; this.gullGo = null; this.gullT = GULL_EVERY * (0.7 + Math.random() * 0.6); return; }
    }
    g.lookAt(q.away ? g.position.clone().add(new THREE.Vector3(q.from.x > 0 ? 1 : -1, 0.3, -0.3)) : at.clone().setY(g.position.y));
    this.gullShadow.position.set(g.position.x, 0.03, g.position.z);
    this.gullShadow.scale.setScalar(clamp(1.6 - g.position.y * 0.15, 0.4, 1.4));
  },

  // ---------- the end of a stop ----------

  /** After a stop with a star: a card, and on to the next one. After the last, or without a star: the tour is over. */
  endStop(rows) {
    const { i, coins, served, stars } = this.tour, n = this.stars(), all = [...stars, n], total = { i: i + 1, coins: coins + this.coins, served: served + this.servedCount, stars: all };
    if (n > 0 && i < STOPS.length - 1) {
      this.state = 'travel';
      this.travelT = 0;
      this.travel = total;
      this.travelRows = rows;
      this.game.audio.play('fanfare');
      this.renderTravel();
      return;
    }
    const sum = all.reduce((a, b) => a + b, 0), done = n > 0;
    this.finish({
      title: done ? t('cook.tourDone') : t('cook.tourEnd', { x: t(`cook.stop.${i}`) }), subtitle: t('cook.tourSub', { n: sum, c: total.coins }), rows,
      stars: done ? (sum >= 8 ? 5 : sum >= 6 ? 4 : 3) : Math.max(1, i),
    });
  },

  renderTravel() {
    this.travelEl?.remove();
    const s = this.travel, n = s.stars[s.stars.length - 1];
    this.travelEl = this.game.ui.results({
      title: `${t(`cook.stop.${s.i - 1}`)}: <span style="color:#ffc93c">${'★'.repeat(n)}</span><span style="color:#d8d2e6">${'★'.repeat(3 - n)}</span>`,
      subtitle: t('cook.tourSub', { n: s.stars.reduce((a, b) => a + b, 0), c: s.coins }), rows: this.travelRows,
      footer: `<span class="blink">${t('cook.travel', { x: t(`cook.stop.${s.i}`) })}</span>`,
    });
  },

  updateTravel(dt) {
    this.travelT += dt;
    if (this.leaving || this.travelT < 1.2) return;
    if (this.players.some((p) => this.input(p)?.aPressed) || this.travelT > 20) { this.leaving = true; this.travelEl?.remove(); this.travelEl = null; this.game.startGame('cook', { tour: this.travel }); }
  },
};
