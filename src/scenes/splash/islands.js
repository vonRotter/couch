import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';

// Splash Squad's three islands, and what lies about on them in free play: soda barrels that burst when a splash
// reaches them (and set each other off), and presents that come down under parachutes: a mega balloon, a shower
// balloon that bursts into five, a towel, and an umbrella. The last two turns count double.

addStrings({
  en: {
    'splash.which': 'Which island?', 'splash.isle.cookie': 'Cookie Hills', 'splash.isle.towers': 'Cake Towers', 'splash.isle.donuts': 'Flying Donuts',
    'splash.tool.mega': 'Mega balloon', 'splash.tool.shower': 'Shower balloon', 'splash.got.towel': 'Dry again!', 'splash.got.umbrella': 'An umbrella!', 'splash.umbrella': 'Saved by the umbrella!',
    'splash.soda': 'Soda!', 'splash.double': 'Last round: everything counts double!', 'splash.x2': 'Double', 'splash.tipSoda': 'Splash a soda barrel, and it bursts!', 'splash.tipGift': 'A present! Walk over and pick it up.',
  },
  no: {
    'splash.which': 'Hvilken øy?', 'splash.isle.cookie': 'Kjeksåsene', 'splash.isle.towers': 'Kaketårnene', 'splash.isle.donuts': 'Flygende smultringer',
    'splash.tool.mega': 'Megaballong', 'splash.tool.shower': 'Dusjballong', 'splash.got.towel': 'Tørr igjen!', 'splash.got.umbrella': 'En paraply!', 'splash.umbrella': 'Reddet av paraplyen!',
    'splash.soda': 'Brus!', 'splash.double': 'Siste runde: Alt teller dobbelt!', 'splash.x2': 'Dobbelt', 'splash.tipSoda': 'Sprut på en brustønne, så sprekker den!', 'splash.tipGift': 'En gave! Gå bort og ta den.',
  },
});

const smooth = (a, b, x) => { const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const LOW = -4;

/** Each island: sky, colors, and shape(r) => { surf(x), plats: [{x, y, rx, ry}], holes: [{x, y, r}] }. No shape: the hills. */
export const ISLES = {
  cookie: { sky: ['#86d8ff', '#fff1f6'] },
  towers: {
    sky: ['#ff9d8a', '#ffe9b8'], sea: 0xff9fb0, cloud: 0xffe4d6,
    frost: { light: [255, 255, 255], base: [255, 244, 224], dark: [222, 190, 150] }, plat: { light: [255, 230, 238], base: [255, 120, 150], dark: [200, 60, 96] },
    cookie: [122, 78, 56], deep: [98, 60, 44], edge: [66, 38, 28], cream: [255, 170, 190], crumbL: [160, 108, 78], crumbD: [84, 50, 36],
    shape(r) {
      const j = [r() * 0.5, r() * 0.5, r() * 0.5];
      const surf = (x) => {
        const a = Math.abs(x), up = smooth(3.4 + j[0], 3.8 + j[0], a) + smooth(5.4 + j[1], 5.8 + j[1], a) + smooth(7.4 + j[2], 7.8 + j[2], a), down = smooth(13, 13.4, a) + smooth(15, 15.4, a) + smooth(16.6, 17, a), e = smooth(18, 20.4, a);
        return (2.3 + 1.3 * (up - down)) * (1 - e) + LOW * e;
      };
      return { surf, plats: [{ x: 0, y: 6.7 + r() * 0.5, rx: 2.9, ry: 0.6 }, { x: -10.4, y: 9.4, rx: 1.5, ry: 0.45 }, { x: 10.4, y: 9.4, rx: 1.5, ry: 0.45 }], holes: [-10.4, 10.4].flatMap((x) => [{ x, y: 3.1, r: 1.25 }]) };
    },
  },
  donuts: {
    sky: ['#6d5bd0', '#ffc4e1'], sea: 0x7a9bff, cloud: 0xe9d8ff,
    frost: { light: [235, 255, 250], base: [120, 226, 214], dark: [54, 160, 156] }, plat: { light: [255, 240, 248], base: [255, 142, 196], dark: [206, 78, 142] },
    cookie: [240, 190, 116], deep: [222, 166, 92], edge: [140, 88, 44], cream: [255, 248, 230], crumbL: [252, 214, 150], crumbD: [206, 146, 78],
    shape(r) {
      const j = () => (r() - 0.5) * 0.5, one = [[-9.4, 2.5, 2.7], [-4.3, 3.7, 2.2]];
      return {
        surf: (x) => { const a = Math.abs(x), k = smooth(12.2, 13.2, a) * (1 - smooth(17.4, 19.6, a)); return (2.3 + 0.25 * Math.sin(x * 1.1)) * k + LOW * (1 - k); },
        plats: [...one.map(([x, y, rx]) => ({ x: x + j(), y: y + j(), rx, ry: 1 })), { x: j(), y: 5.1, rx: 2.3, ry: 1 }, ...one.map(([x, y, rx]) => ({ x: -x + j(), y: y + j(), rx, ry: 1 }))], holes: [],
      };
    },
  },
};
export const ISLE_KEYS = Object.keys(ISLES);

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const geo = (k, fn) => sharedGeo(`spx-${k}`, fn);
const KINDS = ['mega', 'shower', 'towel', 'umbrella'], TINT = { mega: 0x4cc9f0, shower: 0x9b5de5, towel: 0xffc93c, umbrella: 0xff5d73 };

export const Extras = {
  setupExtras() {
    if (!this.extras) return;
    const r = Math.random, xs = [];
    for (let tries = 0; tries < 80 && xs.length < 4; tries++) {
      const x = (xs.length % 2 ? 1 : -1) * (1.5 + r() * 14), y = this.terrain.top(x);
      if (y < 0.9 || xs.some((o) => Math.abs(o - x) < 3) || this.units.some((u) => Math.abs(u.x - x) < 1.7) || Math.abs(this.terrain.top(x + 0.4) - this.terrain.top(x - 0.4)) > 0.5) continue;
      xs.push(x);
      this.addBarrel(x, y);
    }
  },

  addBarrel(x, y) {
    const g = new THREE.Group();
    g.add(mesh(geo('can', () => new THREE.CylinderGeometry(0.42, 0.42, 0.95, 18)), toon(0xe0262f), 0, 0.5, 0), mesh(geo('lid', () => new THREE.CylinderGeometry(0.36, 0.42, 0.1, 18)), toon(0xd7dce8), 0, 1.0, 0), mesh(geo('foot', () => new THREE.CylinderGeometry(0.42, 0.36, 0.1, 18)), toon(0xd7dce8), 0, 0.05, 0), mesh(geo('wave', () => new THREE.TorusGeometry(0.425, 0.07, 6, 24).rotateX(Math.PI / 2 + 0.25)), toon(COLORS.white), 0, 0.52, 0));
    for (const [a, b, c] of [[-0.12, 0.72, 0.1], [0.14, 0.32, 0.08], [0.02, 0.82, 0.06]]) g.add(mesh(geo('fizz', () => new THREE.SphereGeometry(1, 10, 8)), toon(COLORS.white), a, b, 0.41)), g.children.at(-1).scale.setScalar(c);
    g.position.set(x, y, 0);
    this.scene.add(g);
    this.barrels.push({ g, x, y, vy: 0, lit: 0 });
  },

  dropGift(kind = KINDS[Math.floor(Math.random() * KINDS.length)], x = null) {
    for (let i = 0; i < 40 && x === null; i++) { const q = -15 + Math.random() * 30; if (this.terrain.top(q) > 0.9 && !this.units.some((u) => Math.abs(u.x - q) < 1.6) && !this.barrels.some((b) => Math.abs(b.x - q) < 1.2)) x = q; }
    if (x === null) return;
    const g = new THREE.Group(), c = TINT[kind], chute = new THREE.Group(), box = new THREE.Group();
    box.add(mesh(geo('box', () => new THREE.BoxGeometry(0.72, 0.62, 0.62)), toon(COLORS.white), 0, 0.31, 0), mesh(geo('rib', () => new THREE.BoxGeometry(0.18, 0.65, 0.65)), toon(c), 0, 0.31, 0), mesh(geo('rib2', () => new THREE.BoxGeometry(0.75, 0.16, 0.65)), toon(c), 0, 0.31, 0));
    for (const s of [-1, 1]) { const b = mesh(geo('bow', () => new THREE.TorusGeometry(0.13, 0.05, 6, 14)), toon(c), s * 0.13, 0.74, 0); b.rotation.z = s * 0.5; box.add(b); }
    chute.add(mesh(geo('chute', () => new THREE.SphereGeometry(0.95, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(c), 0, 1.7, 0));
    for (const s of [-1, 1]) { const l = mesh(geo('cord', () => new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4)), toon(COLORS.ink), s * 0.55, 1.15, 0); l.rotation.z = -s * 0.65; chute.add(l); }
    g.add(box, chute);
    this.scene.add(g);
    this.gifts.push({ g, chute, kind, x, y: 13.5, air: true, t: 0 });
  },

  /** Before a turn: maybe a present; and from the last pair of turns on, double points. */
  turnExtras() {
    if (!this.extras) return;
    if (this.turnNo === 1) this.later(6, () => this.state === 'play' && this.barrels.length && this.game.ui.toast(t('splash.tipSoda'), 2600));
    if (this.turnNo >= 2 && this.gifts.length < 3 && (this.turnNo === 2 || Math.random() < 0.7)) { this.dropGift(); if (this.turnNo === 2) this.game.ui.toast(t('splash.tipGift'), 2600); }
    if (this.turnNo === this.totalTurns - 1) { this.double = true; this.game.ui.toast(t('splash.double'), 3000); this.game.audio.play('star'); }
  },

  updateExtras(dt) {
    const ter = this.terrain;
    for (const b of [...this.barrels]) {
      if (!ter.solid(b.x, b.y - 0.05)) { b.vy -= 13 * dt; b.y += b.vy * dt; if (ter.solid(b.x, b.y - 0.02)) { while (ter.solid(b.x, b.y)) b.y += 0.03; b.vy = 0; } } else b.vy = 0;
      if (b.lit > 0) { b.lit -= dt; b.g.scale.set(1 + Math.sin(this.time * 60) * 0.12, 1 + Math.sin(this.time * 47) * 0.1, 1); if (b.lit <= 0) { this.removeBarrel(b); this.burst(b); continue; } }
      b.g.position.set(b.x, b.y, 0);
      if (b.y < -0.6) { this.removeBarrel(b); this.puffs.burst(new THREE.Vector3(b.x, 0, 0.5), 0xffffff, { count: 8, size: 0.4, life: 0.6, speed: 3 }); }
    }
    for (const q of [...this.gifts]) {
      q.t += dt;
      if (q.air) {
        q.y -= dt * 3.4;
        q.x = THREE.MathUtils.clamp(q.x + this.wind * 0.05 * dt, -17, 17);
        q.g.rotation.z = Math.sin(q.t * 2.4) * 0.14;
        if (ter.solid(q.x, q.y)) { q.air = false; q.chute.visible = false; q.g.rotation.z = 0; while (ter.solid(q.x, q.y)) q.y += 0.03; this.game.audio.play('land'); }
      } else if (!ter.solid(q.x, q.y - 0.05)) q.y -= dt * 7;
      q.g.position.set(q.x, q.y + (q.air ? 0 : Math.abs(Math.sin(q.t * 3)) * 0.06), 0);
      if (q.y < -0.6) { this.removeGift(q); continue; }
      const u = this.units.find((o) => !o.rescue && Math.hypot(o.x - q.x, o.y - q.y) < 0.95);
      if (u) { this.takeGift(u, q.kind); this.removeGift(q); }
    }
    for (const u of this.units) if (u.umb) u.umb.rotation.z = Math.sin(this.time * 3) * 0.08;
  },

  removeBarrel(b) { this.scene.remove(b.g); this.barrels = this.barrels.filter((o) => o !== b); if (b.owner) this.fuses--; },
  removeGift(q) { this.scene.remove(q.g); this.gifts = this.gifts.filter((o) => o !== q); },

  takeGift(u, kind) {
    const say = (s) => this.floatText(u.x, u.y + u.head + 1, s, u.ctrl.css);
    this.game.audio.play('star');
    this.confetti.burst(new THREE.Vector3(u.x, u.y + 1, 0.4), 0, { count: 18, speed: 4, up: 4, colors: [TINT[kind], COLORS.white, COLORS.gold], life: 0.9, size: 0.14 });
    if (kind === 'towel') { u.soggy = 0; say(t('splash.got.towel')); } else if (kind === 'umbrella') {
      say(t('splash.got.umbrella'));
      if (u.umb) return;
      u.umb = new THREE.Group();
      const top = mesh(geo('umb', () => new THREE.SphereGeometry(0.75, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0xff5d73), 0, 1.45, 0); top.scale.y = 0.6;
      u.umb.add(top, mesh(geo('pole', () => new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6)), toon(COLORS.ink), 0, 0.95, 0));
      u.umb.position.set(0.2, 0, 0.1);
      u.ch.group.add(u.umb);
    } else { u.ctrl.bag[kind] = (u.ctrl.bag[kind] || 0) + 1; say(t(`splash.tool.${kind}`)); }
  },

  /** An umbrella takes the next splash. True if it did. */
  sheltered(u) {
    if (!u.umb) return false;
    u.ch.group.remove(u.umb);
    u.umb = null;
    this.floatText(u.x, u.y + u.head + 0.8, t('splash.umbrella'), '#ff5d73');
    this.game.audio.play('boing');
    return true;
  },

  /** What a splash at (x, y) does to barrels and presents. */
  splashExtras(x, y, radius, owner) {
    for (const b of this.barrels) if (!b.owner && Math.hypot(b.x - x, b.y + 0.5 - y) < radius + 0.75) { b.owner = owner; b.lit = 0.4; this.fuses++; this.game.audio.play('beep'); }
    for (const q of [...this.gifts]) if (Math.hypot(q.x - x, q.y + 0.3 - y) < radius) { this.removeGift(q); this.confetti.burst(new THREE.Vector3(q.x, q.y + 0.4, 0.3), 0, { count: 16, speed: 5, up: 4, colors: [TINT[q.kind], COLORS.white], life: 0.8, size: 0.14 }); }
  },

  /** A soda barrel goes off: a fountain, a crater, and whoever stands near flies. */
  burst(b) {
    this.floatText(b.x, b.y + 2.2, t('splash.soda'), '#e0262f');
    this.puffs.burst(new THREE.Vector3(b.x, b.y + 1.5, 0.4), 0xffe3d0, { count: 26, size: 0.7, life: 1, speed: 6, up: 7 });
    this.splash(b.x, b.y + 0.3, 'soda', b.owner);
    this.game.audio.play('break');
  },

  /** The shower balloon bursts into five small ones that rain down around it. */
  shower(p) {
    for (let i = 0; i < 5; i++) {
      const m = this.projMesh('balloon', p.owner.ctrl.color);
      m.scale.setScalar(0.6);
      m.position.set(p.x, p.y, 0);
      this.scene.add(m);
      this.projectiles.push({ kind: 'mini', x: p.x, y: p.y + 0.35, vx: (i - 2) * 1.7, vy: 6.2 - Math.abs(i - 2) * 0.5, t: 0, bounces: 0, windK: 0.6, owner: p.owner, mesh: m });
    }
  },

  /** Colors for the world around the island. */
  dressIsle(isle) {
    if (!isle.sea) return;
    this.sea.material.color.setHex(isle.sea);
    this.farSea.material = basic(new THREE.Color(isle.sea).multiplyScalar(0.8).getHex());
    for (const c of this.clouds) c.traverse((o) => { if (o.isMesh) o.material = toon(isle.cloud); });
    if (this.isle === 'donuts') { const star = basic(0xffffff); for (let i = 0; i < 60; i++) { const s = mesh(geo('star', () => new THREE.SphereGeometry(0.16, 6, 5)), star, -60 + ((i * 37) % 120), 14 + ((i * 53) % 26), -70); s.scale.setScalar(0.5 + ((i * 7) % 10) / 9); this.scene.add(s); } }
  },
};
