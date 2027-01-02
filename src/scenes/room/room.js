import * as THREE from 'three';
import { BaseScene } from '../../core/scene.js';
import { PLAYER_COLORS } from '../../core/palette.js';
import { t, tFor, getLang } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { say, voiceOn, babbleMode } from '../../core/voice.js';
import { calmOn } from '../../core/assist.js';
import { updateProfile, getProfile } from '../../core/profiles.js';
import { guestWon } from '../../core/guestlink.js';
import { simpleGraphics } from '../../core/gfx.js';
import { hatName } from '../../core/roster.js';
import './strings.js';
import { ROOM, shell, view, furniture, mirror, cat, lamps } from './furniture.js';
import { Child } from './child.js';
import { LISTS, lookOf, nextOf } from './look.js';
import { TOYS, TV_GAMES, OLD_GAMES } from './toys.js';

// The living room: where Couch begins and where every game comes home to. A child walks about at home; every toy is a
// game (toys.js), and playing with it is imagining it: the child sits down, the room goes dark, the toy comes alive, and
// then we are in there. The aquarium is the dive, the television eleven games to play alone, and the controllers on the
// couch are for playing together (scenes/night). The mirror changes how the child looks, and the cat may be petted.
//
// The hour in the window is the real one. A photo of a toy goes up on the wall when its whole game is won.

const SPEED = 4.3, BODY = 0.3, IMAGINE = 2.1; // seconds from sitting down to being there
const CAT = { at: [-8.55, 0.86, 2.35], stand: [-7.45, 2.35], r: 0.95, top: 0.75, name: 'room.cat', act: 'room.pet' };
const MIRROR = { at: [-6.85, 0, 4.0], turn: 0.42, stand: [-6.0, 4.95], r: 0.85, top: 2.35, name: 'room.mirror', act: 'room.look' };

const CSS = `
.rm-name { position: absolute; left: 0; top: 0; background: rgba(58,36,24,.9); color: #fff4e0; border-radius: 16px; padding: 6px 18px 7px; text-align: center; font-weight: 700;
  font-size: clamp(17px, 1.9vw, 30px); line-height: 1.15; white-space: nowrap; box-shadow: 0 4px 0 rgba(30,16,10,.35); will-change: transform; }
.rm-name small { display: block; font-size: .64em; font-weight: 600; color: #ffd68a; }
.rm-name .won { color: #ffd23f; margin-left: 8px; }
.rm-say { position: absolute; left: 50%; bottom: 9vh; transform: translateX(-50%); background: #fffaf0; color: #3a2418; border-radius: 26px; padding: 12px 28px; width: max-content; max-width: min(900px, 88vw); box-sizing: border-box;
  text-align: center; font-weight: 600; font-size: clamp(18px, 2.2vw, 34px); box-shadow: 0 6px 0 rgba(30,16,10,.3); animation: pop-in .3s; }
.rm-dark { position: absolute; inset: 0; background: radial-gradient(circle at 50% 46%, rgba(12,8,30,0) 22%, rgba(12,8,30,.92) 78%); opacity: 0; }
.rm-hint { position: absolute; left: 50%; bottom: 2.4vh; transform: translateX(-50%); background: rgba(58,36,24,.82); color: #fff4e0; border-radius: 999px; padding: 5px 20px; font-weight: 600; font-size: clamp(14px, 1.35vw, 22px); white-space: nowrap; }
.panel.rm-menu { background: #fff6e6; }
.rm-menu .results-title { color: #b5493a; -webkit-text-stroke: 0; font-size: clamp(28px, 3.6vw, 56px); }
.rm-menu .pause-list { width: min(440px, 84vw); gap: 6px; margin: 12px auto 8px; }
.rm-menu .pause-item { border-color: #ecd6b4; padding: 5px 18px; font-size: clamp(16px, 1.7vw, 25px); }
.rm-menu .pause-item.on { border-color: #d86a5c; background: #ffe6cf; }
.rm-menu .pause-item.set { display: flex; justify-content: space-between; gap: 14px; }
.rm-menu .pause-item.set span:last-child { color: #b5493a; white-space: nowrap; }
.rm-menu .sw { display: inline-block; width: 1.1em; height: 1.1em; border-radius: 50%; vertical-align: -.2em; border: 2px solid rgba(58,36,24,.35); }
.rm-menu .pause-list.two { display: grid; grid-template-columns: 1fr 1fr; width: min(760px, 90vw); }
/* the mirror's list is long: narrower rows, so that it fits */
.rm-menu.side .results-title { font-size: clamp(22px, 2.6vw, 42px); }
.rm-menu.side .pause-list { width: min(400px, 44vw); gap: 4px; margin: 8px auto 6px; }
.rm-menu.side .pause-item { padding: 2px 16px; font-size: clamp(15px, 1.45vw, 22px); }
.panel.rm-menu.side { position: absolute; right: 4vw; top: 50%; transform: translateY(-50%); animation: none; }
.a11y-text .rm-name, .a11y-text .rm-say, .a11y-text .rm-hint { zoom: var(--ts); }
`;
function style() {
  if (document.getElementById('rm-style')) return;
  const el = document.createElement('style');
  el.id = 'rm-style'; el.textContent = CSS;
  document.head.appendChild(el);
}

const clock = () => new Date(Date.now() + (Number(window.__islandTimeOffset) || 0));
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class RoomScene extends BaseScene {
  constructor(game, { fromGame = null } = {}) {
    super(game);
    style();
    this.key = 'room';
    this.ownMenu = true; // Esc / Start: the room's own menu
    this.mode = 'walk'; // walk | menu | imagine
    this.prof = game.solo?.profile || null;
    const S = game.roster.progress.room;
    this.save = game.roster.progress.room = S && typeof S === 'object' ? S : {};
    this.k = 0; // how far into the imagining
    this.build();
    this.child = new Child(this.prof);
    this.scene.add(this.child.group);
    this.pos = new THREE.Vector2(-1.2, 4.6);
    this.child.face(0, 1);
    // coming home: next to the toy we were in
    const from = fromGame === 'couch' ? this.toy('pads') : this.toy(this.save.last);
    if (from && fromGame !== 'start') { this.pos.set(...from.stand); this.child.sitting = true; this.child.sit = 1; this.getUp = 0.7; this.lookAt(from); this.child.yaw = this.child.want; this.near = from; }
    this.cam = new THREE.Vector3(this.pos.x, 0.8, 0);
    this.camera.fov = 30;
    this.camera.updateProjectionMatrix();
    this.child.group.position.set(this.pos.x, 0, this.pos.y);
    this.layer = document.createElement('div');
    this.layer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    this.layer.innerHTML = '<div class="rm-dark"></div><div class="rm-name" style="display:none"></div>';
    game.ui.labels.appendChild(this.layer);
    this.dark = this.layer.children[0];
    this.nameEl = this.layer.children[1];
    this.showHint();
    this.onPointer = (e) => this.pointer(e);
    this.onHover = (e) => { game.renderer.domElement.style.cursor = this.mode === 'walk' && this.under(e) ? 'pointer' : ''; };
    game.renderer.domElement.addEventListener('pointerdown', this.onPointer);
    game.renderer.domElement.addEventListener('pointermove', this.onHover);
    this.place(1);
    const h = this.hour;
    game.audio.playMusic(h >= 21 || h < 6 ? 'room.night' : h >= 17 ? 'room.evening' : h < 11 ? 'room.morning' : 'room.day');
  }

  get player() { return this.players[0] || null; }
  get device() { const p = this.player; return p ? this.game.input.get(p.deviceId) : null; }
  get isPad() { return this.device?.type === 'gamepad'; }
  toy(id) { return this.toys?.find((x) => x.id === id) || null; }

  // ---------- the room ----------

  build() {
    const s = this.scene, now = clock();
    this.hour = now.getHours() + now.getMinutes() / 60;
    s.background = new THREE.Color(0x2a1c1a);
    const { g, window: W } = shell();
    this.sky = view(W, this.hour, now.getMonth());
    const F = furniture();
    s.add(g, this.sky.mesh, F.g, F.b.mesh());
    this.solid = F.solid.map(([x, z, hw, hd]) => ({ x, z, hw, hd, a: 0 }));
    this.solid.push({ x: 9.75, z: 0.1, hw: 0.3, hd: 1.9, a: 0 }); // behind the television
    this.mirror = mirror(simpleGraphics());
    this.mirror.position.set(...MIRROR.at); this.mirror.rotation.y = MIRROR.turn;
    this.solid.push({ x: MIRROR.at[0], z: MIRROR.at[2], hw: 0.55, hd: 0.3, a: MIRROR.turn });
    this.cat = cat();
    this.cat.position.set(...CAT.at); this.cat.rotation.y = 0.9;
    this.lamps = lamps();
    s.add(this.mirror, this.cat, this.lamps.g);
    if (this.sky.winter) this.addSnow(W);
    this.toys = TOYS.map((d) => {
      const m = d.make(), o = { ...d, g: m.g, live: m.live, won: guestWon(this.prof?.id, d.go.guest) };
      m.g.position.set(...d.at); m.g.rotation.y = d.turn || 0;
      s.add(m.g);
      if (d.block) this.solid.push({ x: d.at[0], z: d.at[2], hw: d.block[0], hd: d.block[1], a: d.turn || 0 });
      return o;
    });
    this.lights();
    this.photos();
  }

  lights() {
    const s = this.scene, day = this.sky.day, simple = simpleGraphics();
    this.hemi = new THREE.HemisphereLight(new THREE.Color(0xffc48a).lerp(new THREE.Color(0xfff0dc), day), 0x6a4030, 0.72 + 0.58 * day);
    // one light throws the shadows: from up in the front left, like a ceiling lamp off to the side
    this.sun = new THREE.DirectionalLight(new THREE.Color(0xffb874).lerp(new THREE.Color(0xffe9cc), day), 0.95 + 1.05 * day);
    this.sun.position.set(-7, 13, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 34 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 5;
    const dim = 1 - 0.55 * day;
    this.lampL = new THREE.PointLight(0xffb060, 26 * dim, 9, 1.6); this.lampL.position.set(-8.7, 2.5, -1.3);
    this.fireL = new THREE.PointLight(0xff7a30, 14 * dim, 6, 1.6); this.fireL.position.set(6.05, 0.9, -3.8);
    s.add(this.hemi, this.sun, this.lampL, ...(simple ? [] : [this.fireL]));
    this.spot = new THREE.SpotLight(0xffe2b0, 0, 14, 0.36, 0.7, 1.1);
    s.add(this.spot, this.spot.target);
    this.base = { hemi: this.hemi.intensity, sun: this.sun.intensity, lamp: this.lampL.intensity, fire: this.fireL.intensity };
  }

  addSnow(W) {
    const n = 90, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([W[0] + Math.random() * (W[1] - W[0]), W[2] + Math.random() * (W[3] - W[2]), ROOM.back - 0.35 - Math.random() * 0.6], i * 3);
    this.snow = { W, pos, m: new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.055 })) };
    this.scene.add(this.snow.m);
  }

  /** A photo on the wall over the shelf for every game won. */
  photos() {
    const list = this.toys.filter((x) => x.won);
    const r = this.game.renderer, keep = r.getRenderTarget();
    list.forEach((toy, i) => {
      const rt = new THREE.WebGLRenderTarget(256, 224, { samples: 4, colorSpace: THREE.SRGBColorSpace });
      const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 256 / 224, 0.1, 30), box = new THREE.Box3().setFromObject(toy.g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
      sc.background = new THREE.Color([0xf0c987, 0x9fc6d8, 0xe7a893, 0xb4d3a2][i % 4]);
      sc.add(new THREE.HemisphereLight(0xffffff, 0xb08a70, 2.2)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(-2, 4, 3); sc.add(l);
      const parent = toy.g.parent;
      sc.add(toy.g);
      cam.position.set(c.x + size * 0.35, c.y + size * 0.55, c.z + size * 1.75); cam.lookAt(c);
      r.setRenderTarget(rt); r.render(sc, cam);
      parent.add(toy.g);
      const p = new THREE.Group(), paper = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.74, 0.02), new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.9 }));
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.49), new THREE.MeshStandardMaterial({ map: rt.texture, roughness: 0.6 }));
      pic.position.set(0, 0.07, 0.012);
      p.add(paper, pic);
      p.position.set(0.75 + (i % 6) * 0.82, i < 6 ? 3.05 : i < 12 ? 2.2 : 3.9, ROOM.back + 0.03);
      p.rotation.z = Math.sin(i * 5.3) * 0.07;
      this.scene.add(p);
      (this.targets ||= []).push(rt);
    });
    r.setRenderTarget(keep);
  }

  // ---------- walking ----------

  lookAt(o) { this.child.face(o.at[0] - this.pos.x, o.at[2] - this.pos.y); }

  /** Everything there is to do something with: the toys, the cat, and the mirror. */
  get things() { return [...this.toys, CAT, MIRROR]; }

  nearest() {
    let best = null, bd = 1e9;
    for (const o of this.things) {
      const d = Math.hypot(o.stand[0] - this.pos.x, o.stand[1] - this.pos.y);
      if (d < o.r && d / o.r < bd) { bd = d / o.r; best = o; }
    }
    return best;
  }

  /** Stay out of the furniture: pushed to the nearest edge, so walking along it slides. */
  collide(p, skip = false) {
    p.x = THREE.MathUtils.clamp(p.x, -ROOM.x + 0.4, ROOM.x - 0.4);
    p.y = THREE.MathUtils.clamp(p.y, ROOM.back + 0.4, ROOM.front - 0.25);
    if (skip) return;
    for (let n = 0; n < 2; n++) for (const o of this.solid) {
      const c = Math.cos(o.a), s = Math.sin(o.a), dx = p.x - o.x, dz = p.y - o.z;
      let lx = dx * c - dz * s, lz = dx * s + dz * c;
      const ex = o.hw + BODY - Math.abs(lx), ez = o.hd + BODY - Math.abs(lz);
      if (ex <= 0 || ez <= 0) continue;
      if (ex < ez) lx = Math.sign(lx || 1) * (o.hw + BODY); else lz = Math.sign(lz || 1) * (o.hd + BODY);
      p.x = o.x + lx * c + lz * s; p.y = o.z - lx * s + lz * c;
    }
  }

  walk(dt, dx, dz) {
    const m = Math.min(1, Math.hypot(dx, dz));
    if (m > 0.05) {
      this.pos.x += dx * SPEED * dt; this.pos.y += dz * SPEED * dt;
      this.collide(this.pos, this.auto?.stuck > 0.4);
      this.child.face(dx, dz);
      this.child.sitting = false;
    }
    this.child.update(dt, m > 0.05 ? m : 0);
    this.child.group.position.set(this.pos.x, 0, this.pos.y);
  }

  /** Walk there by ourselves (a toy chosen with the mouse, or in the list), then do what is done there. */
  goTo(o) { this.auto = { o, stuck: 0, t: 0 }; }

  autoWalk(dt) {
    const A = this.auto, dx = A.o.stand[0] - this.pos.x, dz = A.o.stand[1] - this.pos.y, d = Math.hypot(dx, dz);
    A.t += dt;
    if (d < 0.14 || A.t > 9) { this.auto = null; if (d >= 0.14) this.pos.set(...A.o.stand); this.near = A.o; this.use(A.o); return; }
    this.walk(dt, dx / d, dz / d);
    A.stuck = d - Math.hypot(A.o.stand[0] - this.pos.x, A.o.stand[1] - this.pos.y) < SPEED * dt * 0.35 || A.stuck > 0.4 ? A.stuck + dt : 0;
    if (A.stuck > 1.6) A.stuck = 0;
  }

  under(e) {
    const r = this.game.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    let best = null, bd = 1e9;
    const test = (o, g) => { const h = ray.intersectObject(g, true)[0]; if (h && h.distance < bd) { bd = h.distance; best = o; } };
    for (const x of this.toys) test(x, x.g);
    test(CAT, this.cat); test(MIRROR, this.mirror);
    return best;
  }

  pointer(e) {
    this.game.input.onActivity?.();
    if (this.mode === 'imagine') { this.k = 1; return; }
    if (this.mode !== 'walk' || this.game.switching) return;
    const o = this.under(e);
    if (o) { this.hideHint(); this.goTo(o); }
  }

  // ---------- doing something ----------

  use(o) {
    this.lookAt(o);
    if (o === CAT) { this.pet(); return; }
    if (o === MIRROR) { this.openLook(); return; }
    if (o.id === 'tv') { this.openTv(); return; }
    this.imagine(o, () => this.launch(o.go));
  }

  pet() {
    this.catPet = 1.6;
    this.game.audio.play('select');
    const p = this.cat.position;
    for (let i = 0; i < 3; i++) this.later(i * 0.25, () => this.confetti.burst(_v.set(p.x + 0.2, p.y + 0.5, p.z), 0, { count: 4, speed: 1.1, up: 1.6, colors: [0xff8fa8, 0xff5d73], life: 1, gravity: -0.6, size: 0.12 }));
  }

  /** Sit down with a toy and drift into it; go() when we are there. */
  imagine(o, go) {
    if (this.mode === 'imagine') return;
    this.mode = 'imagine';
    this.dream = { o, go, t: 0 };
    this.child.sitting = true;
    this.save.last = o.id;
    this.save.played = { ...(this.save.played || {}), [o.id]: (this.save.played?.[o.id] || 0) + 1 };
    this.game.roster.save();
    this.nameEl.style.display = 'none';
    this.hideHint();
    this.game.audio.play('star');
    this.sayEl = document.createElement('div');
    this.sayEl.className = 'rm-say';
    this.sayEl.textContent = t(`room.say.${o.id}`);
    this.layer.appendChild(this.sayEl);
    if (voiceOn()) say(t(`room.say.${o.id}`), 'room.child');
  }

  updateImagine(dt) {
    const D = this.dream, d = this.device;
    D.t += dt;
    if (D.t > 0.5 && (d?.okPressed || d?.aPressed)) D.t = IMAGINE; // (seen it before: straight in)
    this.k = Math.max(this.k, THREE.MathUtils.smoothstep(D.t, 0, IMAGINE * 0.85));
    this.child.reach = 1;
    this.child.update(dt, 0);
    this.sparkT = (this.sparkT || 0) - dt;
    if (this.sparkT < 0 && !calmOn()) { this.sparkT = 0.12; this.confetti.burst(_v.set(D.o.at[0] + (Math.random() - 0.5) * 1.2, D.o.at[1] + 0.3 + Math.random() * D.o.top * 0.6, D.o.at[2] + 0.3), 0, { count: 1, speed: 0.4, up: 0.9, colors: [0xffe79a, 0xffffff, 0xffc66a], life: 1.3, gravity: -0.3, size: 0.028 }); }
    if (D.t >= IMAGINE && !D.gone) { D.gone = true; D.go(); }
  }

  launch(go) {
    const G = this.game;
    if (go.guest) G.launchGuest(go.guest, go.more);
    else if (go.together) G.goTogether();
    else G.startGame(go.game, go.opts || {});
  }

  // ---------- menus ----------

  /** A list to choose from. rows(): [{ text, value?, on(dir) }]; on(0) picks, on(±1) for rows with a value. */
  openList({ title, rows, two = false, back = null, side = false, hint = true }) {
    this.closeList();
    this.mode = 'menu';
    this.nameEl.style.display = 'none';
    this.hideHint();
    this.list = { title, rows, two, back, i: 0, t: 0, hint, el: this.game.ui.panel('', `panel pause rm-menu ${side ? 'side' : ''}`) };
    this.game.audio.play('select');
    this.renderList();
  }

  renderList(read = false) {
    const L = this.list, rows = L.rows(), key = this.isPad ? 'room.menuHintPad' : 'room.menuHint';
    L.i = Math.min(L.i, rows.length - 1);
    L.el.innerHTML = `<div class="results-title">${esc(L.title())}</div>
      <div class="pause-list ${L.two ? 'two' : ''}">${rows.map((r, i) => `<div class="pause-item ${r.value !== undefined ? 'set' : ''} ${i === L.i ? 'on' : ''}"><span>${esc(r.text)}</span>${r.value !== undefined ? `<span>◀ ${r.html ?? esc(r.value)} ▶</span>` : ''}</div>`).join('')}</div>
      <div class="results-footer">${esc(tFor(this.player, key))}</div>`;
    if (read && voiceOn()) { const r = rows[L.i]; say(`${r.text}${r.value ? `: ${r.value}` : ''}`, 'narrator'); }
  }

  closeList() {
    this.list?.el.remove();
    this.list = null;
    this.mode = 'walk';
    this.mirrorOn = false;
  }

  updateList(dt) {
    const L = this.list, d = this.device;
    L.t += dt;
    if (!d) return;
    const rows = L.rows(), n = rows.length, A = this.game.audio;
    let i = L.i;
    if (L.two) { // two columns: up and down within one, left and right across
      if (d.stepY) i = (i - d.stepY * 2 + n * 2) % n;
      if (d.stepX) i = THREE.MathUtils.clamp(i + d.stepX, 0, n - 1);
    } else if (d.stepY) i = (i - d.stepY + n) % n;
    if (i !== L.i) { L.i = i; A.play('select'); this.renderList(true); }
    if (L.t < 0.2) return;
    if (d.backPressed || this.game.input.menuPressed) { A.play('select'); const b = L.back; this.closeList(); b?.(); return; }
    const r = rows[L.i];
    if (r.value !== undefined && (d.stepX || d.okPressed)) { r.on(d.stepX || 1); A.play('select'); if (this.list) this.renderList(true); return; }
    if (d.okPressed && r.value === undefined) { A.play('select'); r.on(0); }
  }

  openMenu(i = 0) {
    const G = this.game, vm = () => (!voiceOn() ? 'off' : babbleMode() ? 'babble' : 'speak');
    this.openList({
      title: () => t('room.menu'),
      rows: () => [
        { text: t('room.m.resume'), on: () => this.closeList() },
        { text: t('room.m.toys'), on: () => this.openToys() },
        { text: t('room.m.look'), on: () => { this.closeList(); this.goTo(MIRROR); } },
        { text: t('assist.title'), on: () => { this.closeList(); this.mode = 'menu'; G.openAssist(() => { this.mode = 'walk'; this.openMenu(3); }); } },
        { text: t('room.m.sound'), value: t(G.audio.muted ? 'room.off' : 'room.on'), on: () => G.audio.toggleMute() },
        { text: t('room.m.voice'), value: t(`room.voice.${vm()}`), on: (dir) => this.stepVoice(vm(), dir) },
        { text: t('room.m.lang'), value: t('lang.name'), on: () => G.toggleLanguage() },
        { text: t('room.m.who'), on: () => { this.closeList(); this.mode = 'gone'; G.openStart(); } },
      ],
    });
    this.list.i = i;
    this.renderList();
  }

  stepVoice(now, dir) {
    const list = ['off', 'speak', 'babble'], G = this.game, want = list[(list.indexOf(now) + dir + 3) % 3];
    if ((want !== 'off') !== voiceOn()) G.toggleVoice();
    if (want !== 'off' && (want === 'babble') !== babbleMode()) G.toggleBabble();
  }

  openToys() {
    this.openList({
      title: () => t('room.toys'), two: true, back: () => this.openMenu(1),
      rows: () => this.toys.map((x) => ({ text: `${x.won ? '★ ' : ''}${t(x.name)}`, on: () => { this.closeList(); this.goTo(x); } })),
    });
  }

  openTv() {
    const tv = this.toy('tv');
    this.openList({
      title: () => t('room.tv'), two: true,
      rows: () => [...TV_GAMES.map((game) => [game, { game }]), ...OLD_GAMES.map((play) => [play, { guest: 'island', more: { play } }])]
        .map(([k, go]) => ({ text: t(`game.${k}`), on: () => { this.closeList(); this.imagine(tv, () => this.launch(go)); } })),
    });
  }

  openLook() {
    const P = this.prof;
    if (!P) return;
    const L = lookOf(P), hats = this.game.roster.unlockedHats(), any = (n) => Math.floor(Math.random() * n);
    const sw = (hex) => `<i class="sw" style="background:#${new THREE.Color(hex).getHexString()}"></i>`;
    const set = () => {
      P.look = { ...L };
      const p = this.player;
      if (p) { p.hat = P.hat; this.game.roster.applyColor(p, P.colorIndex); }
      updateProfile({ ...(getProfile(P.id) || P), look: P.look, hat: P.hat, colorIndex: P.colorIndex });
      this.child.dress(P);
    };
    // turn: how far round the child looks while it is chosen (hair and clothes have a back too)
    const pick = (k, turn = 0) => ({ text: t(`room.l.${k}`), turn, ...(typeof LISTS[k][0] === 'string' ? { value: t(`room.${k}.${LISTS[k][L[k]]}`) } : { value: '', html: sw(LISTS[k][L[k]]) }), on: (d) => { L[k] = nextOf(k, L[k], d); set(); } });
    this.openList({
      title: () => t('room.mirror'), side: true,
      rows: () => [
        pick('skin'), pick('eyes'), pick('face'), pick('glasses'), pick('cut', 1), pick('hair', 1), pick('top', 1),
        { text: t('room.l.color'), value: t(`color.${P.colorIndex}`), html: sw(PLAYER_COLORS[P.colorIndex].hex), on: (d) => { P.colorIndex = (P.colorIndex + d + PLAYER_COLORS.length) % PLAYER_COLORS.length; set(); } },
        pick('trousers'), pick('shoes'),
        { text: t('room.l.hat'), value: hatName(P.hat ?? 1), turn: 0.5, on: (d) => { P.hat = hats[(Math.max(0, hats.indexOf(P.hat ?? 1)) + d + hats.length) % hats.length]; set(); } },
        { text: t('room.l.any'), on: () => { for (const k of Object.keys(LISTS)) if (k !== 'skin') L[k] = any(LISTS[k].length); P.hat = hats[any(hats.length)]; P.colorIndex = any(PLAYER_COLORS.length); set(); this.renderList(); } },
        { text: t('room.l.done'), on: () => this.closeList() },
      ],
    });
    this.mirrorOn = true;
    this.pos.set(...MIRROR.stand);
    this.child.group.position.set(this.pos.x, 0, this.pos.y);
  }

  onLanguage() { if (this.list) this.renderList(); if (this.hintEl) this.showHint(); this.nameFor = null; }

  showHint() {
    this.hintEl?.remove();
    this.hintEl = null;
    if (Object.keys(this.save.played || {}).length >= 2) return; // (known by now)
    this.hintEl = document.createElement('div');
    this.hintEl.className = 'rm-hint';
    const move = this.isPad ? '' : { kb0: 'WASD', kb1: getLang() === 'no' ? 'Piltaster' : 'Arrow keys', kb2: 'IJKL', kb3: getLang() === 'no' ? 'Talltastatur' : 'Numpad' }[this.player?.deviceId] || 'WASD';
    this.hintEl.textContent = tFor(this.player, this.isPad ? 'room.hintPad' : 'room.hint').replace('[MOVE]', move);
    this.layer?.appendChild(this.hintEl);
  }
  hideHint() { if (this.hintEl) this.hintEl.style.display = 'none'; }

  // ---------- every frame ----------

  /** Whoever presses something plays: a pad picked up, or the arrow keys. */
  takeOver() {
    const p = this.player, G = this.game;
    for (const d of G.input.devices.values()) {
      if (d.id === p?.deviceId || !(d.aPressed || d.bPressed || d.cPressed || Math.abs(d.x) + Math.abs(d.y) > 0.6)) continue;
      const now = this.device;
      if (now && (now.a || now.b || Math.abs(now.x) + Math.abs(now.y) > 0.3)) continue;
      if (p) p.deviceId = d.id;
      else { const q = G.roster.join(d); if (q) G.applyProfile(q, this.prof); }
      this.nameFor = null;
      if (this.hintEl) this.showHint();
      return;
    }
  }

  update(dt) {
    this.takeOver();
    const d = this.device;
    if (this.mode === 'imagine') this.updateImagine(dt);
    else if (this.mode === 'menu') { if (this.mirrorOn) this.pose(); this.child.update(dt, 0); if (this.list) this.updateList(dt); } else if (this.mode === 'walk') {
      if (this.game.input.menuPressed) { this.openMenu(); this.idle(dt); return; }
      const mv = d && Math.hypot(d.x, d.y) > 0.05;
      if (this.auto && mv) this.auto = null;
      if (this.auto) this.autoWalk(dt);
      else {
        this.walk(dt, d?.x || 0, -(d?.y || 0));
        if (this.getUp > 0 && !mv) { this.getUp -= dt; if (this.getUp <= 0) this.child.sitting = false; }
        this.near = this.nearest();
        if (this.near && d?.okPressed && this.time > 0.4) this.use(this.near);
      }
    }
    this.live(dt);
  }

  /** Before the mirror: facing us, and turning a little from side to side while hair or clothes are chosen (the mirror shows the back). */
  pose() {
    const turn = this.list?.rows()[this.list.i]?.turn || 0, T = this.time;
    this.child.want = 0.16 + Math.sin(T * 0.9) * (0.12 + turn * 0.4);
  }

  idle(dt) { this.child.update(dt, 0); this.live(dt); }

  live(dt) {
    const T = this.time, k = this.k, o = this.dream?.o;
    this.mirror.userData.live = !o && Math.hypot(this.pos.x - MIRROR.at[0], this.pos.y - MIRROR.at[2]) < 3.2;
    for (const x of this.toys) x.live(dt, x === o ? k : 0, T);
    this.catPet = Math.max(0, (this.catPet || 0) - dt);
    this.cat.scale.set(1, 1 + Math.sin(T * (this.catPet ? 9 : 1.7)) * (this.catPet ? 0.03 : 0.035), 1);
    const F = this.lamps;
    const fl = calmOn() ? 0 : Math.sin(T * 11) * 0.12 + Math.sin(T * 7.3) * 0.1;
    F.fire.material.emissiveIntensity = (1.1 + fl) * (1 - 0.7 * k);
    F.shade.material.emissiveIntensity = 0.9 * (1 - 0.85 * k);
    for (const [i, b] of F.bulbs.entries()) b.material.emissiveIntensity = (1.5 + Math.sin(T * 0.9 + i * 1.7) * 0.4) * (1 - 0.8 * k);
    const B = this.base, dim = 1 - 0.86 * k;
    this.hemi.intensity = B.hemi * dim; this.sun.intensity = B.sun * dim; this.lampL.intensity = B.lamp * dim; this.fireL.intensity = B.fire * (1 + fl) * dim;
    if (o) { this.spot.position.set(o.at[0] - 1, o.at[1] + 6, o.at[2] + 3.5); this.spot.target.position.set(o.at[0], o.at[1] + 0.4, o.at[2]); this.spot.intensity = (o.id === 'aquarium' ? 6 : 42) * k; }
    else if (this.close) { // a clear light by the mirror, so that colours look like themselves in the evening too
      const [x, z] = MIRROR.stand;
      this.spot.position.set(x + 1.3, 2.9, z + 4.2); this.spot.target.position.set(x, 0.95, z); this.spot.intensity = (11 - 9 * this.sky.day) * this.close;
    } else this.spot.intensity = 0;
    this.spot.color.set(o ? 0xffe2b0 : 0xffffff);
    this.child.group.visible = !o || k < 0.7; // (the camera goes past them)
    this.dark.style.opacity = (0.85 * k).toFixed(3);
    if (this.snow) {
      const { pos, W, m } = this.snow;
      for (let i = 0; i < pos.length; i += 3) { pos[i] += Math.sin(T * 0.7 + i) * 0.06 * dt; pos[i + 1] -= (0.25 + (i % 7) * 0.03) * dt; if (pos[i + 1] < W[2]) pos[i + 1] = W[3]; }
      m.geometry.attributes.position.needsUpdate = true;
    }
    this.place(dt);
    this.showName();
  }

  /** The camera: a little above, following half-way, and into the toy while we imagine. */
  place(dt) {
    const o = this.dream?.o, k = this.k, wide = this.camera.aspect, room = Math.max(0, ROOM.x - 4.35 * wide);
    _w.set(THREE.MathUtils.clamp(this.pos.x, -room, room), 0.95, THREE.MathUtils.clamp(this.pos.y * 0.25 - 0.55, -1.4, 0.6));
    this.cam.lerp(_w, Math.min(1, dt * 4));
    _v.copy(this.cam);
    let dist = 17.2, tilt = 0.56;
    // at the mirror: close, and from the front, with room for the list to the right
    this.close = THREE.MathUtils.clamp((this.close || 0) + (this.mirrorOn ? 1.6 : -2.2) * dt, 0, 1);
    if (this.close) { const c = THREE.MathUtils.smoothstep(this.close, 0, 1); _w.set(MIRROR.stand[0] + 0.72 * Math.max(1, wide * 0.8), 1.08, MIRROR.stand[1]); _v.lerp(_w, c); dist = THREE.MathUtils.lerp(dist, 5.0, c); tilt = THREE.MathUtils.lerp(tilt, 0.1, c); }
    if (o) { _w.set(o.at[0], o.at[1] + (o.focus?.[0] ?? o.top * 0.32), o.at[2]); _v.lerp(_w, k); dist = THREE.MathUtils.lerp(dist, o.focus?.[1] ?? Math.max(4.5, o.top * 2.6 + 1.3), k * k); tilt = THREE.MathUtils.lerp(tilt, 0.36, k); }
    this.camera.position.set(_v.x, _v.y + Math.sin(tilt) * dist, _v.z + Math.cos(tilt) * dist);
    this.camera.lookAt(_v);
  }

  showName() {
    const o = this.mode === 'walk' && !this.auto ? this.near : null;
    if (!o) { if (this.nameEl.style.display !== 'none') this.nameEl.style.display = 'none'; this.nameFor = null; return; }
    if (this.nameFor !== o) {
      this.nameFor = o;
      this.nameEl.innerHTML = `${esc(t(o.name))}${o.won ? '<span class="won">★</span>' : ''}<small>${esc(tFor(this.player, o.act || 'room.play'))}</small>`;
      if (voiceOn()) say(t(o.name), 'narrator');
    }
    this.game.ui.place(this.nameEl, _v.set(o.at[0], o.at[1] + o.top, o.at[2]), this.camera, true);
  }

  render(r) {
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    r.render(this.scene, this.camera);
    r.toneMapping = THREE.NoToneMapping;
    r.toneMappingExposure = 1;
  }

  dispose() {
    this.game.renderer.domElement.removeEventListener('pointerdown', this.onPointer);
    this.game.renderer.domElement.removeEventListener('pointermove', this.onHover);
    this.game.renderer.domElement.style.cursor = '';
    for (const rt of this.targets || []) rt.dispose();
    this.mirror.userData.glass?.dispose();
    super.dispose();
  }
}
