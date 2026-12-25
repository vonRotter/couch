import * as THREE from 'three';
import { timingScale, struggle, overcame } from '../../core/assist.js';
import { report as passportReport } from '../../core/passport.js';
import { toon } from '../../core/palette.js';
import { t, tFor } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { FISH, pickFish } from './sea.js';
import { give } from './save.js';
import { hourOf } from './save.js';
import { mesh, sph, cyl } from './models.js';
import { SEA_Y } from './map.js';
import './stringssea.js';

// The fishing minigame. Cast with [A], wait for the bobber to dip, press [A] to hook, then hit [A] when the
// moving marker is inside the green zone (each fish needs a few hits; three misses and it swims away).
// No timers you can lose to while reeling: a kid can take their time. Which fish bites depends on the
// place (river, pier/shore, the dive boat) and the real hour.
//
// Every fish has its own way on the line (FISH[id].move):
//   dash   the marker rushes and slows down in turn         drift  the green slides to and fro
//   puff   the green swells and shrinks                     hide   the marker goes behind a cloud of sand (or ink)
//   dark   the green shows for a moment now and then        jump   the green leaps to a new place, and blinks before it does
// The gold line in the middle of the green counts double. The shy ones nibble first: the bobber twitches, and only a
// real bite pulls it under. Now and then a BIG one bites (one more hit; it counts as two). Lengths are kept (sea.size).

const CSS = `
.isl-fish { left: 50%; bottom: calc(1.4vh + clamp(84px, 8vw, 118px)); transform: translateX(-50%); width: min(560px, 80vw); text-align: center; }
.isl-fish .bar { position: relative; height: 34px; border-radius: 999px; background: rgba(43,35,64,.75); border: 4px solid #fff; box-shadow: 0 4px 0 rgba(43,35,64,.25); overflow: hidden; }
.isl-fish .zone { position: absolute; top: 0; bottom: 0; background: #3ddc97; border-radius: 999px; }
.isl-fish .mark { position: absolute; top: -4px; bottom: -4px; width: 8px; margin-left: -4px; background: #ffd84a; border-radius: 4px; box-shadow: 0 0 0 2px #2b2340; }
.isl-fish .zone i { position: absolute; left: 41%; width: 18%; top: 0; bottom: 0; background: #ffe47a; border-radius: 6px; }
.isl-fish .zone.soon { background: #a8f0cf; }
.isl-fish .cloud { position: absolute; top: 0; bottom: 0; background: linear-gradient(90deg, transparent, #c9a878 18%, #b8925f 82%, transparent); z-index: 2; }
.isl-fish .cloud.ink { background: linear-gradient(90deg, transparent, #2b2340 18%, #1b1430 82%, transparent); }
.isl-fish .bar.dark { background: #0d0b1c; }
.isl-fish .bar.big { border-color: #ffd23f; }
.isl-fish .bar.miss { animation: isl-shake .3s; }
@keyframes isl-shake { 25% { transform: translateX(-8px); } 75% { transform: translateX(8px); } }
.isl-fish .row { display: flex; justify-content: center; gap: 8px; margin-top: 6px; font-weight: 700; font-size: clamp(14px, 1.4vw, 21px); color: #fff; paint-order: stroke fill; -webkit-text-stroke: .2em #2b2340; }
.isl-fish .dots span { display: inline-block; width: 14px; height: 14px; border-radius: 50%; background: rgba(255,255,255,.5); margin: 0 2px; border: 2px solid #2b2340; }
.isl-fish .dots span.on { background: #3ddc97; }
.isl-fish .dots span.x { background: #ff5d73; }
.isl-catch { left: 50%; top: 42%; transform: translate(-50%, -50%); background: rgba(255,250,240,.98); border-radius: 24px; border: 4px solid #4cc9f0; padding: 12px 28px 14px;
  text-align: center; box-shadow: 0 8px 0 rgba(43,35,64,.25); font-weight: 700; animation: isl-pop .5s; }
.isl-catch img { width: clamp(90px, 10vw, 150px); height: clamp(90px, 10vw, 150px); display: block; margin: 0 auto; }
.isl-catch .nm { font-size: clamp(20px, 2.4vw, 36px); }
.isl-catch .sub { font-size: clamp(13px, 1.2vw, 18px); opacity: .7; }
.isl-catch .new { display: inline-block; background: #ff5d73; color: #fff; border-radius: 999px; padding: 0 12px; font-size: clamp(13px, 1.2vw, 18px); margin-bottom: 4px; }
`;

function injectStyle() {
  if (document.getElementById('isl-fish-style')) return;
  const el = document.createElement('style');
  el.id = 'isl-fish-style';
  el.textContent = CSS;
  document.head.appendChild(el);
}

export class Fishing {
  constructor(host) {
    injectStyle();
    this.host = host;
    this.state = null;
    this.el = document.createElement('div');
    this.el.className = 'isl-fish';
    this.el.style.display = 'none';
    host.hud.root.appendChild(this.el);
    this.card = document.createElement('div');
    this.card.className = 'isl-catch';
    this.card.style.display = 'none';
    host.hud.root.appendChild(this.card);
    this.bobber = new THREE.Group();
    this.bobber.add(mesh(sph(0.14, 10, 8), 0xffffff, 0, 0.05, 0, false), mesh(sph(0.145, 10, 8, 0), 0xff5d73, 0, 0.12, 0, false), mesh(cyl(0.015, 0.015, 0.2, 4), 0x2b2340, 0, 0.28, 0, false));
    this.bobber.visible = false;
    host.scene.add(this.bobber);
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffffff }));
    this.line.frustumCulled = false;
    this.line.visible = false;
    host.scene.add(this.line);
    this.tip = new THREE.Vector3();
  }

  get active() { return !!this.state; }

  /** Cast toward a water point. where: river, pier or boat. */
  start(where, x, z) {
    const P = this.host.player;
    this.where = where;
    this.state = 'cast';
    this.t = 0;
    this.from = new THREE.Vector3(P.x, P.y + 1.6, P.z);
    this.to = new THREE.Vector3(x, SEA_Y + 0.02, z);
    this.bobber.visible = true;
    this.line.visible = true;
    this.host.swingTool();
    this.host.game.audio.play('whoosh');
  }

  stop() {
    this.state = null;
    this.bobber.visible = false;
    this.line.visible = false;
    this.el.style.display = 'none';
    this.host.hud.setPrompt('');
  }

  prompt(text) {
    this.el.style.display = 'none';
    this.host.hud.setPrompt(text);
  }

  renderMeter(miss = false) {
    const R = this.reel;
    const dots = [...Array(R.need)].map((_, i) => `<span class="${i < R.hits ? 'on' : ''}"></span>`).join('') + ' ' + [...Array(3)].map((_, i) => `<span class="${i < R.misses ? 'x' : ''}"></span>`).join('');
    this.el.style.display = '';
    const f = FISH[this.fish], ink = f?.shape === 'squid' || f?.shape === 'octopus';
    const cloud = R.move === 'hide' ? `<div class="cloud ${ink ? 'ink' : ''}" style="left:${(R.cloud * 100).toFixed(1)}%;width:${(R.cloudW * 100).toFixed(1)}%"></div>` : '';
    this.el.innerHTML = `<div class="bar ${miss ? 'miss' : ''} ${R.move === 'dark' ? 'dark' : ''} ${R.big ? 'big' : ''}"><div class="zone"><i></i></div>${cloud}<div class="mark"></div></div>
      <div class="row"><span class="dots">${dots}</span></div><div class="row">${esc(R.move ? t(`fm.${R.move}`) : tFor(this.host.player?.p, 'isl.fish.reel'))}</div>`;
    this.markEl = this.el.querySelector('.mark');
    this.zoneEl = this.el.querySelector('.zone');
    this.placeZone();
  }

  placeZone() {
    const R = this.reel, z = this.zoneEl;
    if (!z) return;
    z.style.left = `${((R.zc - R.w / 2) * 100).toFixed(1)}%`;
    z.style.width = `${(R.w * 100).toFixed(1)}%`;
    z.style.opacity = R.move === 'dark' ? R.light.toFixed(2) : 1;
    z.classList.toggle('soon', R.move === 'jump' && R.leap < 0.5);
  }

  /** What the fish does with the bar this frame. */
  act(R, dt) {
    const T = (R.t += dt);
    let v = 1;
    if (R.move === 'dash') v = 0.55 + 1.05 * Math.max(0, Math.sin(T * 2.3)) ** 2;
    else if (R.move === 'drift') { R.zc += R.zd * R.drift * dt; const e = R.w / 2; if (R.zc < e) { R.zc = e; R.zd = 1; } if (R.zc > 1 - e) { R.zc = 1 - e; R.zd = -1; } }
    else if (R.move === 'puff') { R.w = R.w0 * (1 + 0.5 * Math.sin(T * 1.9)); R.zc = Math.min(1 - R.w / 2, Math.max(R.w / 2, R.zc)); }
    else if (R.move === 'dark') { const k = (T % 2.6) / 2.6; R.light = k < 0.3 ? 1 : Math.max(0, 1 - (k - 0.3) * 9); }
    else if (R.move === 'jump' && (R.leap -= dt) <= 0) {
      R.leap = 2.3;
      const at = R.zc;
      for (let i = 0; i < 9 && Math.abs(R.zc - at) < 0.25; i++) R.zc = R.w / 2 + Math.random() * (1 - R.w);
      this.host.puffs.burst(this.bobber.position.clone(), 0xffffff, { count: 7, speed: 2.4, up: 3, size: 0.22, life: 0.5 });
      this.host.game.audio.play('bubble');
    }
    R.p += R.dir * R.speed * v * dt;
  }

  update(inp, dt) {
    if (!this.state) return false;
    const host = this.host, P = host.player;
    this.t += dt;
    // fishing line from the rod tip to the bobber
    P.hand.getWorldPosition(this.tip);
    this.tip.y += 0.7;
    const pos = this.line.geometry.attributes.position;
    pos.setXYZ(0, this.tip.x, this.tip.y, this.tip.z);
    pos.setXYZ(1, this.bobber.position.x, this.bobber.position.y + 0.3, this.bobber.position.z);
    pos.needsUpdate = true;
    const nm = (k, v) => tFor(P.p, k, v);
    switch (this.state) {
      case 'cast': {
        const k = Math.min(1, this.t / 0.45);
        this.bobber.position.lerpVectors(this.from, this.to, k);
        this.bobber.position.y += Math.sin(k * Math.PI) * 2;
        if (k >= 1) {
          this.state = 'wait';
          this.t = 0;
          this.wait = 1.5 + Math.random() * 3;
          this.fish = pickFish(this.where, hourOf()); // (who is down there: the shy ones nibble first)
          const n = FISH[this.fish]?.rare ? Math.floor(Math.random() * 3) : 0;
          this.nibbles = [...Array(n)].map((_, i) => 0.9 + i * 1.3 + Math.random() * 0.5);
          if (n) this.wait = Math.max(this.wait, this.nibbles[n - 1] + 1.1);
          host.puffs.burst(this.to.clone(), 0xffffff, { count: 8, speed: 2, up: 1.5, size: 0.25, life: 0.5 });
          host.game.audio.play('bubble');
        }
        break;
      }
      case 'wait':
        this.bobber.position.y = this.to.y + Math.sin(this.t * 3) * 0.04;
        this.prompt(nm('isl.fish.wait'));
        if (this.nibbles.length && this.t > this.nibbles[0]) { this.nibbles.shift(); this.twitch = 0.32; host.game.audio.play('bubble'); host.puffs.burst(this.to.clone(), 0xffffff, { count: 3, speed: 1.4, up: 1, size: 0.18, life: 0.4 }); }
        if ((this.twitch = Math.max(-0.4, (this.twitch ?? 0) - dt)) > 0) this.bobber.position.y -= 0.07 * Math.sin((this.twitch / 0.32) * Math.PI);
        if (this.t > this.wait) {
          this.state = 'bite';
          this.t = 0;
          host.game.audio.play('beep');
          host.puffs.burst(this.to.clone(), 0xffffff, { count: 12, speed: 3, up: 2, size: 0.3, life: 0.6 });
        } else if (inp.aPressed || inp.bPressed) { if (inp.aPressed && this.twitch > -0.4) host.game.ui.toast(t('fm.nibble'), 2000); this.stop(); return true; }
        break;
      case 'bite':
        this.bobber.position.y = this.to.y - 0.18 + Math.sin(this.t * 30) * 0.06;
        this.prompt(`❗ ${nm('isl.fish.bite')}`);
        if (inp.aPressed) {
          const f = FISH[this.fish];
          // forgiving timing ("Help me play"): a wider green zone
          const w = (f.zone + (host.save.unlocks.goldRod ? 0.08 : 0)) * timingScale(host.player?.p);
          const big = host.save.sea.caught >= 4 && Math.random() < 0.12, w0 = Math.min(0.6, w);
          this.reel = { p: 0, dir: 1, zc: 0.3 + Math.random() * 0.4, w: w0, w0, speed: f.speed * (f.move === 'drift' ? 0.7 : f.move === 'dark' ? 0.55 : 0.8), need: f.hits + (big ? 1 : 0), hits: 0, misses: 0,
            move: f.move, big, t: 0, gold: 0, zd: Math.random() < 0.5 ? 1 : -1, drift: 0.13 + f.rare * 0.04, light: 1, leap: 2.3, cloudW: 0.3, cloud: 0.35 };
          this.moveCloud();
          if (big) { host.game.ui.toast(t('fm.big'), 1800); host.game.audio.play('fanfare'); }
          this.state = 'reel';
          this.t = 0;
          host.game.audio.play('dash');
          this.renderMeter();
          host.hud.setPrompt('');
        } else if (this.t > 1.1 * timingScale(host.player?.p)) { struggle(host, host.player?.p, 'timing', 'fish'); this.result(false, 'isl.fish.late'); }
        break;
      case 'reel': {
        const R = this.reel;
        this.act(R, dt);
        if (R.p > 1) { R.p = 2 - R.p; R.dir = -1; }
        if (R.p < 0) { R.p = -R.p; R.dir = 1; }
        if (this.markEl) this.markEl.style.left = `${(R.p * 100).toFixed(1)}%`;
        this.placeZone();
        this.bobber.position.x = this.to.x + Math.sin(this.t * 7) * (R.big ? 0.4 : 0.15);
        if (inp.aPressed) {
          if (Math.abs(R.p - R.zc) <= R.w / 2 + 0.02) {
            const gold = Math.abs(R.p - R.zc) <= Math.max(0.012, R.w * 0.09 + 0.006);
            R.hits += gold ? 2 : 1;
            if (gold) { R.gold++; host.game.ui.toast(t('fm.perfect'), 1000); }
            host.game.audio.play(gold ? 'star' : 'pop');
            host.puffs.burst(this.bobber.position.clone(), 0xffffff, { count: 10, speed: 3, up: 2, size: 0.3, life: 0.5 });
            if (R.hits >= R.need) { overcame(host, 'fish'); passportReport(host, 'fish', { ok: true, clean: R.misses === 0, species: this.fish }); this.result(true); break; }
            R.zc = R.w / 2 + Math.random() * (1 - R.w);
            R.leap = 2.3;
            R.t = R.move === 'dark' ? 0 : R.t;
            this.moveCloud();
            this.renderMeter();
          } else {
            R.misses++;
            host.game.audio.play('bump');
            if (R.misses >= 3) { struggle(host, host.player?.p, 'timing', 'fish'); passportReport(host, 'fish', { ok: false }); this.result(false, 'isl.fish.escaped'); break; }
            this.renderMeter(true);
          }
        } else if (inp.bPressed) this.result(false, 'isl.fish.letGo');
        break;
      }
      case 'result':
        this.bobber.visible = false;
        this.line.visible = false;
        if (this.t > 0.4 && (inp.aPressed || inp.bPressed || this.t > 3.2)) {
          this.card.style.display = 'none';
          this.stop();
          this.host.afterFish?.(this.caught ? this.fish : null);
        }
        break;
    }
    return true;
  }

  /** The cloud the marker goes behind: over one side of the green, so its edge still shows. */
  moveCloud() {
    const R = this.reel, side = Math.random() < 0.5 ? -1 : 1;
    R.cloud = Math.min(1 - R.cloudW, Math.max(0, R.zc + side * (R.cloudW / 2 + R.w * 0.12) - R.cloudW / 2));
  }

  result(ok, why) {
    const host = this.host, S = host.save;
    this.state = 'result';
    this.t = 0;
    this.el.style.display = 'none';
    this.caught = ok;
    if (!ok) {
      host.hud.setPrompt('');
      const txt = t(why);
      host.game.ui.toast(txt, 1600);
      host.game.audio.play('splat');
      this.t = 2.6; // short pause, then fish again
      return;
    }
    const id = this.fish;
    const isNew = !S.sea.log[id];
    S.sea.log[id] = (S.sea.log[id] || 0) + 1;
    S.sea.caught++;
    const R = this.reel ?? { need: 3, gold: 0 };
    give(S, id, R.big ? 2 : 1); // (a big one is two meals)
    // how long it is: a clean pull with gold hits lands the longer ones
    const cm = Math.max(1, Math.round((FISH[id].cm ?? 30) * (0.72 + Math.random() * 0.38 + Math.min(0.2, R.gold * 0.07)) * (R.big ? 1.85 : 1))); // (a big one is always longer than any other)
    const best = (S.sea.size ??= {})[id] || 0, record = cm > best;
    if (record) S.sea.size[id] = cm;
    host.markDirty();
    host.game.audio.play(isNew ? 'fanfare' : 'star');
    host.confetti.burst(this.bobber.position.clone().add(new THREE.Vector3(0, 1, 0)), 0, { count: 26, speed: 4, up: 4, life: 1, gravity: -9, colors: [FISH[id].color, FISH[id].color2, 0xffffff] });
    const name = t(`isl.i.${id}`);
    this.card.innerHTML = `${isNew ? `<div class="new">${esc(t('isl.fish.new'))}</div>` : ''}<img src="${host.picture(id)}" alt=""><div class="nm">${esc(name)}</div><div class="sub" style="opacity:1">${esc(t('fm.size', { n: cm }))}${record && best ? ` · ${esc(t('fm.record'))}` : ''}${R.big ? ` · ${esc(t('fm.two'))}` : ''}</div><div class="sub">${esc(t(`isl.where.${FISH[id].where}`))}</div>`;
    this.card.style.display = '';
  }

  dispose() {
    this.line.geometry.dispose();
    this.line.material.dispose();
  }
}
