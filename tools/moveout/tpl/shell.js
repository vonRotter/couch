import * as THREE from 'three';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '../style.css';

import { Input, buttonLabel, setPadLayout } from './input.js';
import { Roster } from './roster.js';
import { AudioEngine } from './audio.js';
import { UI, esc } from './ui.js';
import { t, tFor, addStrings, setLang, getLang, setButtonSource, stringKeys } from './i18n.js';
import { setVoice, voiceOn, hasVoice, say, setBabble, babbleMode, setVoiceAudio, voiceLog } from './voice.js';
import * as assist from './assist.js';
import { settingsFor, deviceSettings, screenSettings, assistVersion, TEXT_SIZES, setCalm } from './assist.js';
import { AssistMenu, OfferCard, schemeKeys } from './assistmenu.js';
import { refreshOutlines } from './outline.js';
import { TutorialCard, wantsTutorial } from './tutorial.js';
import { setProfileVoice } from './profiles.js';
import { couch, couchProfile, homeUrl, saveKey, tell, addPlayTime } from './couch.js';

// What stands round the game: drawing, input, sound, the pause menu, "Help me play", saving, and the way back to
// Couch. The game itself is one scene (src/main.js starts it) that knows nothing of where it was opened from.

addStrings({
  en: {
    'shell.sound': 'Sound', 'shell.voice': 'Read aloud', 'shell.voice.off': 'off', 'shell.voice.speak': 'voices', 'shell.voice.babble': 'babble',
    'shell.lang': 'Language', 'shell.title': 'To the title', 'shell.home': 'Back to Couch', 'shell.playing': 'Playing as {name}',
    'shell.on': 'on', 'shell.off': 'off',
  },
  no: {
    'shell.sound': 'Lyd', 'shell.voice': 'Les høyt', 'shell.voice.off': 'av', 'shell.voice.speak': 'stemmer', 'shell.voice.babble': 'babling',
    'shell.lang': 'Språk', 'shell.title': 'Til forsiden', 'shell.home': 'Tilbake til Couch', 'shell.playing': '{name} spiller',
    'shell.on': 'på', 'shell.off': 'av',
  },
});

const SETTINGS_KEY = 'couch-games.device'; // this device's choices, the same in every game: { lang, voice, babble, muted }
const IDLE_AFTER = 180; // seconds without a press: not counted as playing
const SETS = new Set(['sound', 'voice', 'lang']); // pause menu rows that switch in place

function readDevice() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch { return {}; }
}

export class Shell {
  /** game: the save's name and the key Couch knows it by. Scene: the game. */
  constructor({ game, key, Scene }) {
    this.id = game;
    this.key = key;
    this.Scene = Scene;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.localClippingEnabled = true;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    document.getElementById('app').appendChild(this.renderer.domElement);

    this.device = readDevice();
    const prof = couchProfile();
    this.solo = prof ? { profile: prof } : null;
    setLang(couch?.lang || this.device.lang || (navigator.language?.match(/^(no|nb|nn)/) ? 'no' : 'en'));
    setVoice(prof ? prof.voice === true : this.device.voice === true);
    setBabble(prof ? prof.babble === true : this.device.babble === true);

    this.input = new Input();
    this.roster = new Roster(saveKey(game));
    this.roster.join(this.input.get('kb0'), prof); // (the first other device pressed takes over: takeOver())
    setButtonSource((b, only) => {
      const devs = (only ? [this.input.get(only)] : this.roster.players.map((p) => this.input.get(p.deviceId))).filter(Boolean);
      return [...new Set(devs.map((d) => buttonLabel(d, b)))];
    });

    this.audio = new AudioEngine();
    this.audio.muted = this.device.muted === true;
    setVoiceAudio(this.audio);
    this.ui = new UI(document.getElementById('ui'));
    this.lastActivity = performance.now();
    this.input.onActivity = () => { this.audio.ensure(); this.lastActivity = performance.now(); };

    this.assist = assist; // (tests)
    this.voiceLog = voiceLog;
    this.stringKeys = stringKeys;
    this.current = null;
    this.switching = false;
    this.played = 0;
    this.last = performance.now();

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pagehide', () => this.keep());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.keep(); });
    // the browser's Back button can bring this page back just as it was left, behind the wipe: start it afresh
    window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

    this.setScene(() => this.makeScene());
    this.ui.open();
    this.loop();
  }

  makeScene(opts = {}) { return new this.Scene(this, { key: this.key, ...opts }); }

  /** Write down what is not saved yet: the game's own progress and the play time. */
  keep() {
    this.current?.saveNow?.();
    addPlayTime(this.id, this.played);
    this.played = 0;
  }

  /** An event worth knowing at home (couch.js). */
  tell(event) { tell(this.id, event); }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.current?.resize(w, h);
  }

  setScene(make) {
    if (this.current) this.current.dispose();
    this.ui.clear();
    this.tutorialCard = null; // (a card for the old scene went with it)
    this.input.clearLatches();
    this.sceneAt = performance.now();
    this.current = make();
    this.current.resize(window.innerWidth, window.innerHeight);
    this.applyScreenSettings();
  }

  /** Switch scenes behind the circle wipe. */
  transition(make) {
    if (this.switching) return;
    this.switching = true;
    this.audio.play('whoosh');
    this.ui.wipe(() => this.setScene(make)).then(() => { this.switching = false; });
  }

  /** The game is over, or given up: its title again. */
  goHub() { this.transition(() => this.makeScene()); }

  /** Out of the game, back to the living room. */
  goHome() {
    if (this.switching) return;
    this.switching = true;
    this.keep();
    this.audio.play('whoosh');
    this.ui.wipe(() => { location.href = homeUrl(); });
  }

  // ---------- one player, whichever device they hold ----------

  /** Playing with something else now (a pad picked up, the arrow keys): it takes over at the first press. */
  takeOver() {
    const p = this.roster.players[0];
    if (!p) return;
    const now = this.input.get(p.deviceId);
    if (now?.a || now?.b || now?.c) return;
    for (const d of this.input.devices.values()) {
      if (d.id === p.deviceId || !(d.aPressed || d.bPressed || d.cPressed)) continue;
      p.deviceId = d.id;
      this.current?.onDevice?.();
      return;
    }
  }

  // ---------- "Help me play" (assist.js) ----------

  /** Give the player's device their settings: remapped buttons, hold to toggle, and the scene's hold buttons. */
  applyDeviceSettings(force = false) {
    const sig = `${assistVersion()}|${this.roster.players.map((p) => `${p.deviceId}:${p.profileId || ''}`).join(',')}`;
    if (force || sig !== this.deviceSig) {
      this.deviceSig = sig;
      const extra = new Set();
      for (const d of this.input.devices.values()) {
        const p = this.roster.players.find((q) => q.deviceId === d.id);
        const s = p ? settingsFor(p) : this.solo ? settingsFor({ profileId: this.solo.profile.id }) : deviceSettings();
        d.toggle = !!s.toggle;
        if (!p) { d.latch = {}; d.tapLatch = {}; }
        if (d.type === 'keyboard') {
          const k = schemeKeys(s, d.scheme);
          d.keys = ['a', 'b', 'c'].every((b) => k[b][0] === d.scheme[b][0]) ? null : k;
          if (d.keys) for (const b of ['a', 'b', 'c']) extra.add(d.keys[b][0]);
        } else d.padMap = s.pad || null;
      }
      this.input.extraCodes = extra;
      this.applyScreenSettings();
    }
    for (const d of this.input.devices.values()) { d.holdKeys = this.current?.holdButtons || []; d.tapHoldKeys = this.current?.tapHoldButtons || []; }
  }

  /** Hold to toggle: a small chip per held button, so a latched hold is never a surprise. */
  updateHoldChips() {
    if (!this.holdEl) {
      this.holdEl = document.createElement('div');
      this.holdEl.className = 'ui-holds';
      this.ui.root.appendChild(this.holdEl);
    }
    let html = '';
    if (!this.pause && (this.current?.holdButtons || this.current?.tapHoldButtons)) {
      const fresh = this.current.tapHoldHint !== false && performance.now() - (this.sceneAt || 0) < 9000;
      for (const p of this.roster.players) {
        const d = this.input.get(p.deviceId);
        if (!d?.toggle) continue;
        const chip = (key, k) => `<div class="hold-chip" style="--c:${p.css}">${esc(tFor(p, key, { name: p.name, b: `[${k.toUpperCase()}]` }))}</div>`;
        for (const k of d.holdKeys) if (d.latch[k]) html += chip('assist.held', k);
        for (const k of d.tapHoldKeys) if (d.tapLatch[k]) html += chip('assist.held', k); else if (fresh) html += chip('assist.tapHold', k);
      }
    }
    if (html !== this.holdHtml) { this.holdHtml = html; this.holdEl.innerHTML = html; }
  }

  /** Text size, outlines, and less flashing for the whole screen. */
  applyScreenSettings() {
    const s = screenSettings(this);
    const root = document.documentElement;
    root.style.setProperty('--ts', String(TEXT_SIZES[s.text] || 1));
    root.classList.toggle('a11y-text', s.text > 0);
    root.classList.toggle('a11y-contrast', !!s.contrast);
    root.classList.toggle('a11y-calm', !!s.calm);
    setCalm(s.calm);
    this.ui.textScale = TEXT_SIZES[s.text] || 1;
    if (this.contrastOn !== !!s.contrast || this.outlinedScene !== this.current) {
      this.contrastOn = !!s.contrast;
      this.outlinedScene = this.current;
      refreshOutlines(this.current?.scene, this.contrastOn);
      this.current?.onContrast?.(this.contrastOn);
    }
  }

  openAssist(onClose = null) {
    if (this.assistMenu) return;
    const p = this.solo?.profile;
    this.audio.play('select');
    this.assistMenu = new AssistMenu(this, {
      targets: [p ? { id: p.id, name: p.name } : { id: '', name: t('assist.everyone') }],
      onClose: () => { this.assistMenu = null; this.applyDeviceSettings(true); onClose?.(); },
    });
  }

  /** The game noticed repeated tries (assist.js struggle()): offer the matching help, unless a menu is up. */
  offerAssist({ kind, player, skip = null }) {
    if (this.offer || this.assistMenu || this.pause || this.switching) return false;
    this.offer = new OfferCard(this, { kind, player, skip, onClose: () => { this.offer = null; } });
    return true;
  }

  /**
   * The first card of a tutorial (tutorial.js): "Show me how" or "I know how to play", the first time. Resolves
   * 'show', 'skip' (remembered) or 'seen' (not needed here). The game waits behind the card.
   */
  askTutorial({ id, title, players = this.roster.players }) {
    if (!wantsTutorial(this, players, id)) return Promise.resolve('seen');
    if (this.tutShow?.has(id)) return Promise.resolve('show');
    return new Promise((resolve) => {
      const card = new TutorialCard(this, {
        id, title, players,
        onAnswer: (k) => {
          if (this.tutorialCard === card) this.tutorialCard = null;
          if (k === 'show') (this.tutShow ||= new Set()).add(id);
          resolve(k);
        },
      });
      this.tutorialCard = card;
    });
  }

  // ---------- this device's choices ----------

  setDevice(patch) {
    Object.assign(this.device, patch);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.device)); } catch { /* storage unavailable */ }
  }

  toggleSound() { this.setDevice({ muted: this.audio.toggleMute() }); }

  toggleLanguage() {
    setLang(getLang() === 'en' ? 'no' : 'en');
    this.setDevice({ lang: getLang() });
    if (couch) { couch.lang = getLang(); try { sessionStorage.setItem('couch.session', JSON.stringify(couch)); } catch { /* storage unavailable */ } }
    this.current?.onLanguage?.();
  }

  /** Read aloud: off, voices, or babble (the characters babble, the narrator still reads). */
  get voiceMode() { return !voiceOn() ? 'off' : babbleMode() ? 'babble' : 'speak'; }
  stepVoice(dir = 1) {
    const list = ['off', 'speak', 'babble'];
    const m = list[(list.indexOf(this.voiceMode) + dir + 3) % 3];
    const on = m !== 'off', bab = m === 'babble';
    setVoice(on); setBabble(bab);
    if (this.solo) { Object.assign(this.solo.profile, { voice: on, babble: bab }); setProfileVoice(this.solo.profile.id, on, bab); } else this.setDevice({ voice: on, babble: bab });
    if (on && !hasVoice()) this.ui.toast(t('voice.none'), 4500);
    else if (on) say(t('voice.sample'), 'narrator');
  }

  // ---------- the pause menu ----------

  pauseItems() {
    return ['resume', ...(this.current?.tutorialActive?.() ? ['skiptut'] : []), 'assist', 'sound', 'voice', 'lang', 'title', 'home'];
  }

  openPause() {
    this.pause = { index: 0, el: null };
    this.audio.play('select');
    this.renderPause();
  }

  renderPause() {
    const val = { sound: () => t(this.audio.muted ? 'shell.off' : 'shell.on'), voice: () => t(`shell.voice.${this.voiceMode}`), lang: () => t('lang.name') };
    const name = { resume: 'pause.resume', skiptut: 'pause.skiptut', assist: 'assist.title' };
    const row = (k, i) => {
      const on = i === this.pause.index ? 'on' : '';
      const label = esc(t(name[k] || `shell.${k}`));
      return SETS.has(k)
        ? `<div class="pause-item set ${on}"><span>${label}</span><span class="assist-val">◀ ${esc(val[k]())} ▶</span></div>`
        : `<div class="pause-item ${on}">${label}</div>`;
    };
    const who = this.solo?.profile.name ? `<div class="pause-who">${esc(t('shell.playing', { name: this.solo.profile.name }))}</div>` : '';
    const html = `<div class="results-title">${t('pause.title')}</div>${who}
      <div class="pause-list">${this.pauseItems().map(row).join('')}</div>
      <div class="results-footer">${t('pause.hint')}</div>`;
    if (!this.pause.el) {
      this.pause.el = this.ui.panel(html, 'panel pause');
      // a card of the game's own already up would stand beside the pause menu: hidden while paused
      this.pause.hid = [...this.ui.center.children].filter((e) => e !== this.pause.el && e.style.display !== 'none').map((e) => [e, e.style.display]);
      for (const [e] of this.pause.hid) e.style.display = 'none';
      this.ui.root.classList.add('is-paused');
    } else this.pause.el.innerHTML = html;
  }

  closePause() {
    this.pause?.el?.remove();
    for (const [e, d] of this.pause?.hid || []) e.style.display = d;
    this.ui.root.classList.remove('is-paused');
    this.pause = null;
  }

  updatePause() {
    const P = this.pause;
    for (const p of this.roster.players) {
      const d = this.input.get(p.deviceId);
      if (!d) continue;
      const items = this.pauseItems(), n = items.length;
      if (d.stepY) { P.index = (P.index - d.stepY + n) % n; this.audio.play('select'); this.renderPause(); }
      if (d.backPressed) { this.closePause(); this.audio.play('select'); return; } // a pad's B goes back, and never picks
      const k = items[P.index];
      if (SETS.has(k) && (d.okPressed || d.stepX)) {
        if (k === 'sound') this.toggleSound();
        else if (k === 'lang') this.toggleLanguage();
        else this.stepVoice(d.stepX || 1);
        this.audio.play('select');
        this.renderPause();
        continue;
      }
      if (!d.okPressed) continue;
      this.closePause();
      if (k === 'assist') this.openAssist(() => { this.openPause(); this.pause.index = this.pauseItems().indexOf('assist'); this.renderPause(); });
      else if (k === 'skiptut') { this.current.skipTutorial?.(); this.ui.toast(t('tut.skipped'), 2600); }
      else if (k === 'title') this.goHub();
      else if (k === 'home') this.goHome();
      return;
    }
  }

  // ---------- every frame ----------

  loop() {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 1 / 30);
    this.last = now;
    this.tick(dt);
    this.ui.fitPanels();
    if (!this.current) return;
    if (this.current.render) this.current.render(this.renderer);
    else this.renderer.render(this.current.scene, this.current.camera);
  }

  tick(dt) {
    if (performance.now() - this.lastActivity < IDLE_AFTER * 1000 && !document.hidden) {
      this.played += dt;
      if (this.played >= 20) { addPlayTime(this.id, this.played); this.played = 0; }
    }
    setPadLayout(this.current?.padLayout || 'default');
    this.applyDeviceSettings();
    this.input.update();
    this.takeOver();
    this.updateHoldChips();
    if (this.contrastOn && (this.outlineT = (this.outlineT || 0) + dt) > 0.5) { this.outlineT = 0; refreshOutlines(this.current?.scene, true); }
    this.step(dt);
    this.input.endFrame();
  }

  /** What is in front gets the time: help, a tutorial's first card, the pause menu, then the game. */
  step(dt) {
    const front = this.assistMenu || this.offer || (!this.switching && this.tutorialCard);
    if (front) { front.update(dt); return; }
    if (this.input.menuPressed && !this.switching && this.current && (this.pause || !this.current.ownMenu)) { // (ownMenu: Esc closes the game's own panel first)
      if (this.pause) this.closePause(); else this.openPause();
      return;
    }
    if (this.pause) { this.updatePause(); return; }
    if (!this.current) return;
    const gdt = dt * (this.current.speedable ? screenSettings(this).speed : 1); // game speed ("Help me play")
    this.current.baseUpdate(gdt);
    if (!this.switching) this.current.update(gdt);
    else this.current.idle?.(gdt);
  }

  /** Test hook: advance the game by fixed steps without rendering. */
  simulate(seconds, dt = 1 / 60) {
    for (let s = 0; s < seconds; s += dt) this.tick(dt);
  }
}
