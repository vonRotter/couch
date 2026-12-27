import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo, symHtml } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeGrumble } from '../../core/critters.js';
import { makeStar } from '../../core/world.js';
import { markA11y } from '../../core/outline.js';
import { VotePicker } from '../../core/vote.js';
import { esc } from '../../core/ui.js';
import { COURSES, THEMES } from './courses.js';

// Rooftop Rush in free play: a vote (the cup of three courses, or one of them), grumble rivals who run the same
// course with the same moves, golden feathers on the risky routes, and what moves on the later courses: lifts,
// awnings that give way, drones, the train's signals, and steam vents. Points: 5, 3, 2, 1 by finish, 1 per feather.

addStrings({
  en: {
    'rc.what': 'What do you race?', 'rc.cup': 'The whole cup', 'rc.course.0': 'The Rooftops', 'rc.course.1': 'The Harbour', 'rc.course.2': 'The Night Express',
    'rc.hud': 'Course {n}/3', 'rc.next': 'Next: {x}', 'rc.rival.0': 'Swift', 'rc.rival.1': 'Dawdle', 'rc.feather': '{name}: a golden feather, +1 point!',
    'rc.pts': '{n} points', 'rc.detail': 'Times: {a}', 'rc.feathers': 'Feathers: {n}', 'rc.after': 'After {n} of 3', 'rc.win': '{name} wins the Rooftop Cup!', 'rc.sub': 'Points for each finish, and one for every feather',
    'runner.sign.lift': 'Wait for the lift', 'runner.sign.awning': 'Quick, they give way!', 'runner.sign.drone': 'Hop over the drone', 'runner.sign.train': 'Red: jump · yellow: slide', 'runner.sign.vent': 'Jump into the steam',
  },
  no: {
    'rc.what': 'Hva skal dere løpe?', 'rc.cup': 'Hele cupen', 'rc.course.0': 'Hustakene', 'rc.course.1': 'Havna', 'rc.course.2': 'Nattekspressen',
    'rc.hud': 'Løype {n}/3', 'rc.next': 'Neste: {x}', 'rc.rival.0': 'Kvikk', 'rc.rival.1': 'Somle', 'rc.feather': '{name}: en gullfjær, +1 poeng!',
    'rc.pts': '{n} poeng', 'rc.detail': 'Tider: {a}', 'rc.feathers': 'Fjær: {n}', 'rc.after': 'Etter {n} av 3', 'rc.win': '{name} vinner takcupen!', 'rc.sub': 'Poeng for hver målgang, og ett for hver fjær',
    'runner.sign.lift': 'Vent på heisen', 'runner.sign.awning': 'Fort, de gir etter!', 'runner.sign.drone': 'Hopp over dronen', 'runner.sign.train': 'Rød: hopp · gul: skli', 'runner.sign.vent': 'Hopp ut i dampen',
  },
});

const POINTS = [5, 3, 2, 1, 1, 1, 1, 1];
const mesh = (geo, color, x, y, z, o) => { const m = new THREE.Mesh(geo, toon(color, o)); m.position.set(x, y, z); return m; };

export const RooftopCup = {
  voteCourse(go) {
    this.state = 'vote';
    this.picker = new VotePicker(this, {
      title: () => t('game.runner'),
      vote: { question: () => t('rc.what'), def: 'cup', options: [{ value: 'cup', label: () => t('rc.cup') }, ...[0, 1, 2].map((i) => ({ value: i, label: () => t(`rc.course.${i}`) }))] },
      onDone: (v) => { this.picker = null; this.state = 'intro'; this.setCup(v); go(); },
    });
  },

  setCup(v) {
    this.choice = v;
    this.list = v === 'cup' ? [0, 1, 2] : [v];
    this.leg = 0;
    if (this.list[0] !== this.courseNo) this.loadCourse(this.list[0]);
  },

  /** Alone: a quick one and a slow one; two or three players meet the quick one. */
  addRivals() {
    const n = [2, 1, 1][this.players.length - 1] || 0;
    const used = new Set(this.players.map((p) => p.colorIndex ?? PLAYER_COLORS.findIndex((c) => c.hex === p.color)));
    const free = PLAYER_COLORS.map((c, i) => ({ ...c, i })).filter((c) => !used.has(c.i));
    for (let i = 0; i < n; i++) {
      const c = free[i], name = t(`rc.rival.${i}`), body = makeGrumble(c.hex), pivot = new THREE.Group(), group = new THREE.Group();
      const band = mesh(sharedGeo('rcBand', () => new THREE.TorusGeometry(0.4, 0.07, 8, 22).rotateX(Math.PI / 2 - 0.15)), COLORS.white, 0, 0.74, 0); // a headband with loose ends
      const tail = mesh(sharedGeo('rcTail', () => new THREE.BoxGeometry(0.12, 0.05, 0.5)), COLORS.white, 0.1, 0.74, -0.6);
      body.add(band, tail);
      pivot.add(body);
      group.add(pivot);
      let sq = 1, yaw = Math.PI / 2;
      const ch = {
        group, pivot, spin: 0, targetYaw: 0, faceSide(d) { yaw = d * 1.15; }, squash(s) { sq = s; },
        update: (dt, { moving, vy }) => {
          sq += (1 - sq) * Math.min(1, dt * 10);
          body.rotation.y = yaw;
          body.scale.set(1.15 / Math.sqrt(sq), 1.15 * sq, 1.15 / Math.sqrt(sq));
          body.position.y = Math.abs(Math.sin(this.time * 14)) * 0.1 * moving;
          tail.rotation.x = Math.sin(this.time * 16) * 0.3 + vy * 0.02;
        },
      };
      const e = this.makeRunner({ bot: true, color: c.hex, css: c.css, colorIndex: c.i, name }, this.ents.length, ch);
      e.skill = i ? 0.15 : 0.55;
      e.speedK = i ? 0.76 : 0.93;
      this.ents.push(e);
    }
  },

  /** A rival that falls three times at the same place floats across to the next roof. */
  rivalFell(e) {
    e.ai ??= {};
    e.ai.falls = Math.abs((e.ai.fellAt ?? -99) - e.lastSafe.x) < 6 ? (e.ai.falls || 0) + 1 : 1;
    e.ai.fellAt = e.lastSafe.x;
    if (e.ai.falls < 3) return;
    const next = this.solids.filter((s) => (s.kind === 'roof' || s.kind === 'wagon') && s.x > e.lastSafe.x + 1).sort((a, b) => a.x - b.x)[0];
    if (next) e.lastSafe = { x: next.x + 2, y: next.y + next.h };
  },

  // ---------- one course after the other ----------

  loadCourse(i) {
    this.world?.traverse((o) => { if (o.isMesh && !o.geometry.userData.shared) o.geometry.dispose(); });
    this.world?.removeFromParent();
    for (const s of this.signLabels || []) s.el.remove();
    this.courseNo = i;
    this.course = COURSES[i]();
    this.solids = this.course.solids;
    this.buildCity();
    this.buildMoving();
    this.finishOrder = [];
    this.finishTimer = null;
    this.raceTime = 0;
    this.camX = 8;
    this.camY = 7;
    const y0 = this.solids[0].y + this.solids[0].h;
    this.checkpoint = { x: 2, y: y0 };
    (this.ents || []).forEach((e, k) => {
      Object.assign(e, { state: 'play', t: 0, hook: null, slideT: 0, dashT: 0, dashCd: 0, tumble: 0, safeT: 0, facing: 1, ai: null, finishTime: 0, lastSafe: { x: 2, y: y0 } });
      Object.assign(e.body, { x: 2 + k, y: y0, vx: 0, vy: 0, h: 1.1, grounded: true, ground: null });
      e.bubble.visible = e.rope.visible = false;
    });
  },

  /** The race is over: points, and on to the next course. True if the cup goes on. */
  legOver(ranked) {
    if (!this.cup) return false;
    ranked.forEach((e, i) => { e.points += e.state === 'done' || i === 0 ? POINTS[i] : 0; e.times.push(e.state === 'done' ? e.finishTime : null); });
    this.leg++;
    if (this.leg >= this.list.length) return false;
    this.state = 'between';
    const order = [...this.ents].sort((a, b) => b.points - a.points);
    this.game.ui.setTop('');
    this.game.ui.banner(t('rc.after', { n: this.leg }), `${order.map((e) => `${e.p.name} ${e.points}`).join(' · ')}`, 2600);
    this.game.audio.play('fanfare');
    this.later(3, () => {
      if (this.state !== 'between') return;
      this.game.ui.wipe(() => {
        if (this.state !== 'between' || this.game.current !== this) return;
        this.loadCourse(this.list[this.leg]);
        this.updateCamera(1);
        this.game.ui.banner(t('rc.hud', { n: this.leg + 1 }), t(`rc.course.${this.courseNo}`), 1500);
        this.later(1.9, async () => { await this.game.ui.countdown(this.game.audio, 450); if (this.game.current === this && this.state === 'between') this.state = 'play'; });
      });
    });
    return true;
  },

  cupResult() {
    const ranked = [...this.ents].sort((a, b) => b.points - a.points), top = ranked[0], whole = this.list.length > 1;
    return {
      title: whole ? t('rc.win', { name: top.p.name }) : t('kart.winsRace', { name: top.p.name }),
      subtitle: whole ? t('rc.sub') : t(`rc.course.${this.courseNo}`),
      rows: ranked.map((e, i) => ({
        css: e.p.css, name: e.p.name, value: t('rc.pts', { n: e.points }), crown: i === 0,
        detail: [t('rc.detail', { a: e.times.map((s) => (s ? `${s.toFixed(1)} s` : '-')).join(' · ') }), e.feathers ? t('rc.feathers', { n: e.feathers }) : ''].filter(Boolean).join(' · '),
      })),
      stars: top.p.bot ? 2 : whole ? 5 : 3, won: !top.p.bot,
    };
  },

  // ---------- what moves ----------

  buildMoving() {
    const c = this.course, w = this.world;
    this.drones = c.drones.map((d) => {
      const g = new THREE.Group();
      g.add(mesh(sharedGeo('rcDrone', () => new THREE.SphereGeometry(0.42, 18, 12).scale(1.15, 0.7, 1)), 0x55607e, 0, 0, 0), mesh(sharedGeo('rcEye', () => new THREE.SphereGeometry(0.16, 12, 10)), 0xff3b54, 0, 0, 0.36));
      const rot = [-1, 1].map((s) => { g.add(mesh(sharedGeo('rcArm', () => new THREE.BoxGeometry(0.5, 0.07, 0.1)), 0x39415c, s * 0.5, 0.18, 0)); const r = mesh(sharedGeo('rcRotor', () => new THREE.BoxGeometry(0.72, 0.03, 0.1)), COLORS.white, s * 0.68, 0.28, 0); g.add(r); return r; });
      markA11y(g, 'enemy');
      w.add(g);
      return { ...d, g, rot, x: d.x0 };
    });
    this.gates = [];
    this.gateRuns = c.gates.map((q) => ({ ...q, t: 1.5, n: 0 }));
    this.feathers = c.feathers.map((f) => {
      const g = new THREE.Group();
      const v = mesh(sharedGeo('rcFeather', () => new THREE.SphereGeometry(0.42, 14, 10).scale(0.42, 1.15, 0.16)), COLORS.gold, 0, 0, 0), q = mesh(sharedGeo('rcQuill', () => new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6)), 0xfff3c4, 0, -0.15, 0.06);
      v.rotation.z = q.rotation.z = -0.4;
      g.add(v, q);
      g.position.set(f.x, f.y, 0);
      markA11y(g, 'item');
      w.add(g);
      return { ...f, g };
    });
    for (const v of c.vents) {
      const y0 = Math.max(v.y0, -3);
      w.add(mesh(sharedGeo('rcVent', () => new THREE.CylinderGeometry(1.5, 1.7, 1.2, 20)), 0x8a90ad, v.x, y0, 0));
      const col = new THREE.Mesh(new THREE.PlaneGeometry(v.w, v.y1 - y0), basic(0xffffff, { transparent: true, opacity: 0.16 }));
      col.position.set(v.x, (v.y1 + y0) / 2, -0.4);
      w.add(col);
    }
  },

  makeGate(q) {
    const high = q.n % 3 === 1 || (q.n > 3 && q.n % 2 === 1), g = new THREE.Group();
    if (high) { // slide under it
      g.add(mesh(new RoundedBoxGeometry(0.5, 3.6, 2.2, 2, 0.1), 0xffc93c, 0, 2.55, 0));
      for (let i = 0; i < 3; i++) { const s = mesh(new THREE.BoxGeometry(0.52, 0.4, 2.22), COLORS.ink, 0, 1.3 + i * 1.1, 0); g.add(s); }
    } else { // jump over it
      g.add(mesh(new RoundedBoxGeometry(0.5, 0.95, 2.2, 2, 0.1), 0xff3b54, 0, 0.48, 0), mesh(new THREE.BoxGeometry(0.52, 0.22, 2.22), COLORS.white, 0, 0.5, 0));
    }
    g.add(mesh(sharedGeo('rcLamp', () => new THREE.SphereGeometry(0.2, 12, 10)), high ? 0xffc93c : 0xff3b54, 0, high ? 4.55 : 1.15, 0, { emissive: 0x553300 }));
    markA11y(g, 'enemy');
    this.world.add(g);
    this.gates.push({ g, x: q.x1, x0: q.x0, y: q.y, speed: q.speed, high });
    q.n++;
  },

  /** Lifts first (whoever stands on one goes along), then everything else. */
  updateMoving(dt) {
    const go = this.state === 'play' || this.state === 'intro' || this.state === 'between';
    for (const s of this.solids) {
      if (s.mv) {
        const m = s.mv, k = (1 - Math.cos(((this.time + m.phase) / m.period) * Math.PI * 2)) / 2, x = m.x + m.dx * k, y = m.y + m.dy * k;
        s.dx = x - s.x; s.dy = y - s.y;
        s.x = x; s.y = y;
        s.mesh.position.set(x + s.w / 2, y + s.h / 2, -0.2);
      } else if (s.kind === 'awning') {
        if (s.t > 0) {
          s.t += dt;
          if (s.t > 0.65 && s.y > -20) { s.y = -40; this.game.audio.play('break'); }
          if (s.t > 3.6) { s.t = 0; s.y = s.home; }
        }
        const fallen = s.t > 0.65 ? s.t - 0.65 : 0;
        s.mesh.position.set(s.x + s.w / 2 + (s.t > 0 && !fallen ? Math.sin(this.time * 60) * 0.06 : 0), s.home + s.h / 2 - fallen * fallen * 14, -0.2);
        s.mesh.rotation.z = fallen * 0.4;
      }
    }
    for (const e of this.ents) if (e.body.grounded && e.body.ground?.kind === 'awning' && !e.body.ground.t) e.body.ground.t = 0.01;
    for (const d of this.drones) {
      d.x = d.x0 + (d.x1 - d.x0) * (1 - Math.cos((this.time / d.period) * Math.PI * 2)) / 2;
      d.g.position.set(d.x, d.y + Math.sin(this.time * 5) * 0.06, 0);
      for (const r of d.rot) r.rotation.y += dt * 40;
      if (go) for (const e of this.ents) if (e.state === 'play' && Math.abs(e.body.x - d.x) < 0.7 && e.body.y < d.y + 0.25 && e.body.y + e.body.h > d.y - 0.25) this.tumble(e, d.x);
    }
    for (const q of this.gateRuns) if (this.state === 'play' && this.ents.some((e) => e.state === 'play' && e.body.x > q.x0 - 14 && e.body.x < q.x1) && (q.t -= dt) <= 0) { q.t = q.every; this.makeGate(q); }
    this.gates = this.gates.filter((g) => {
      g.x -= g.speed * dt;
      g.g.position.set(g.x, g.y, -0.1);
      for (const e of this.ents) {
        const b = e.body;
        if (e.state !== 'play' || Math.abs(b.x - g.x) > 0.55) continue;
        if (g.high ? b.y + b.h > g.y + 0.75 && b.y < g.y + 4.3 : b.y < g.y + 0.85 && b.y > g.y - 0.5) this.tumble(e, g.x);
      }
      if (g.x > g.x0) return true;
      this.puffs.burst(new THREE.Vector3(g.x, g.y + 0.8, 0), 0xffffff, { count: 6, size: 0.3, life: 0.4 });
      g.g.removeFromParent();
      return false;
    });
    for (const v of this.course.vents) {
      if (Math.random() < 0.7) this.puffs.burst(new THREE.Vector3(v.x + (Math.random() - 0.5) * v.w * 0.7, Math.max(-2, v.y0) + Math.random() * (v.y1 - 1), 0.2), 0xffffff, { count: 1, size: 0.4, life: 0.7, speed: 0.4, up: 9, gravity: 0 });
      for (const e of this.ents) {
        const b = e.body;
        if (e.state !== 'play' || e.hook || Math.abs(b.x - v.x) > v.w / 2 || b.y > v.y1) continue;
        b.vy = Math.min(13, b.vy + 150 * dt);
        e.canDash = true;
      }
    }
    for (const f of this.feathers) {
      if (f.got) continue;
      f.g.rotation.y += dt * 2.2;
      f.g.position.y = f.y + Math.sin(this.time * 2.5 + f.x) * 0.15;
      const e = this.state === 'play' && this.ents.find((o) => !o.p.bot && o.state === 'play' && Math.hypot(o.body.x - f.x, o.body.y + 0.55 - f.y) < 1.15);
      if (!e) continue;
      f.got = true;
      f.g.removeFromParent();
      e.feathers++;
      e.points++;
      this.game.audio.play('star');
      this.game.ui.toast(t('rc.feather', { name: e.p.name }), 1600);
      this.confetti.burst(new THREE.Vector3(f.x, f.y, 0.3), COLORS.gold, { count: 22, speed: 6 });
    }
  },

  /** Knocked over: thrown back, and out of control for a moment. */
  tumble(e, fromX) {
    if (e.safeT > 0) return;
    e.tumble = 0.45;
    e.safeT = 1.4;
    e.slideT = e.dashT = 0;
    e.hook = null;
    e.rope.visible = false;
    e.body.h = 1.1;
    e.body.vx = (Math.sign(e.body.x - fromX) || -1) * 6;
    e.body.vy = 8;
    e.body.grounded = false;
    this.game.audio.play('dizzy');
    this.puffs.burst(new THREE.Vector3(e.body.x, e.body.y + 0.6, 0.4), COLORS.gold, { count: 8, size: 0.25, life: 0.5 });
  },

  /** Everybody on one line from start to flag. */
  raceStrip() {
    const marks = [...this.ents].reverse().map((e) => {
      const k = Math.max(0, Math.min(1, e.body.x / this.course.flag.x));
      return `<span title="${esc(e.p.name)}" style="position:absolute;left:${(k * 100).toFixed(1)}%;top:50%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:${e.p.css};border:3px solid #fff;display:flex;align-items:center;justify-content:center;font-size:11px;color:#2b2640">${symHtml(e.p)}</span>`;
    }).join('');
    return `<div class="pill" style="padding-left:22px;padding-right:22px"><span style="position:relative;display:inline-block;width:min(30vw,340px);height:8px;border-radius:4px;background:#e6def5">${marks}<span style="position:absolute;right:-16px;top:-9px">⚑</span></span></div>`;
  },

  dressSolid(sd) {
    if (sd.kind === 'lift') {
      const g = new THREE.Group();
      g.add(mesh(new RoundedBoxGeometry(sd.w, sd.h, 2.4, 2, 0.1), 0xffc93c, 0, 0, 0));
      for (let x = -sd.w / 2 + 0.5; x < sd.w / 2; x += 1) { const s = mesh(new THREE.BoxGeometry(0.3, sd.h + 0.02, 2.42), COLORS.ink, x, 0, 0); s.rotation.z = 0.5; s.scale.y = 0.7; g.add(s); }
      if (sd.mv.dy) for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.06, 14, 0.06), 0x55607e, s * (sd.w / 2 - 0.2), 7, -1));
      return g;
    }
    if (sd.kind === 'awning') {
      const g = new THREE.Group(), n = Math.round(sd.w / 0.5);
      for (let i = 0; i < n; i++) g.add(mesh(new RoundedBoxGeometry(sd.w / n, sd.h, 2.4, 1, 0.04), i % 2 ? COLORS.white : 0xff5d73, -sd.w / 2 + ((i + 0.5) * sd.w) / n, 0, 0));
      return g;
    }
    return null;
  },

  /** The sea, the moon, or the wheels of the train. */
  dressTheme(w, T) {
    if (T.sea) {
      this.waves = [0, 1, 2].map((i) => { const m = mesh(new THREE.PlaneGeometry(420, 7), [0x4aa8d8, 0x3b9acb, T.sea][i], 120, -5.6 - i * 0.7, -6 + i * 3.4); w.add(m); return m; });
      for (const x of [42, 104, 172]) { // cranes
        const c = new THREE.Group();
        c.add(mesh(new THREE.BoxGeometry(1, 26, 1), 0xe0667a, 0, 6, 0), mesh(new THREE.BoxGeometry(20, 0.9, 0.9), 0xe0667a, 5, 19, 0), mesh(new THREE.BoxGeometry(0.1, 8, 0.1), 0x55607e, 13, 15, 0), mesh(new RoundedBoxGeometry(3, 2, 1.6, 2, 0.1), 0x4f86c6, 13, 10.6, 0));
        c.position.set(x, 0, -9);
        w.add(c);
      }
    } else this.waves = null;
    if (T.night) {
      this.moon = mesh(new THREE.CircleGeometry(4, 40), 0xfff1c2, 0, 0, -30);
      w.add(this.moon);
      for (let i = 0; i < 70; i++) { const s = makeStar(0xfff6d8); s.scale.setScalar(0.25 + (i % 4) * 0.1); s.position.set(((i * 37.7) % 290) - 15, 12 + ((i * 13.3) % 22), -26); w.add(s); }
      for (const sd of this.solids) if (sd.kind === 'wagon') for (let x = sd.x + 2.5; x < sd.x + sd.w; x += 4) { const wh = mesh(sharedGeo('rcWheel', () => new THREE.CylinderGeometry(1, 1, 0.4, 20).rotateX(Math.PI / 2)), 0x2b2640, x, sd.y + sd.h - 6.4, 1.1); w.add(wh); }
    } else this.moon = null;
  },

  updateTheme() {
    if (this.waves) this.waves.forEach((m, i) => { m.position.y = -5.6 - i * 0.7 + Math.sin(this.time * 1.2 + i * 2) * 0.25; });
    if (this.moon) this.moon.position.set(this.camX + 13, this.camY + 9, -30);
  },
};
export { THEMES };
