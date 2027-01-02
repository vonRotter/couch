import * as THREE from 'three';
import { t } from './i18n.js';
import { symbolOf, symHtml } from './palette.js';

const _v = new THREE.Vector3();

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** HTML overlay shared by every scene: banners, HUD chips, labels, results. */
export class UI {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div class="ui-labels"></div>
      <div class="ui-top"></div>
      <div class="ui-corner"></div>
      <div class="ui-center"></div>
      <div class="ui-bar"></div>
      <div class="ui-toast"></div>
      <div class="ui-wipe"></div>`;
    this.labels = root.querySelector('.ui-labels');
    this.top = root.querySelector('.ui-top');
    this.corner = root.querySelector('.ui-corner');
    this.center = root.querySelector('.ui-center');
    this.barEl = root.querySelector('.ui-bar');
    this.toastEl = root.querySelector('.ui-toast');
    this.wipeEl = root.querySelector('.ui-wipe');
    this.barCache = '';
    this.textScale = 1; // "Help me play" text size (main.js)
  }

  clear() {
    this.labels.innerHTML = '';
    this.top.innerHTML = '';
    this.corner.innerHTML = '';
    this.center.innerHTML = '';
    this.barEl.innerHTML = '';
    this.toastEl.innerHTML = '';
    this.barCache = '';
  }

  setTop(html) {
    if (this.top.innerHTML !== html) this.top.innerHTML = html;
  }

  setCorner(html) {
    if (this.corner.innerHTML !== html) this.corner.innerHTML = html;
  }

  toast(text, ms = 1600) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.toastEl.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  banner(title, sub = '', ms = 1700) {
    const el = document.createElement('div');
    el.className = 'banner';
    el.innerHTML = `<div class="banner-title">${esc(title)}</div>${sub ? `<div class="banner-sub">${esc(sub)}</div>` : ''}`;
    this.center.appendChild(el);
    return new Promise((res) => setTimeout(() => { el.remove(); res(); }, ms));
  }

  async countdown(audio, ms = 600) {
    for (const n of ['3', '2', '1']) {
      audio.play('beep');
      await this.banner(n, '', ms);
    }
    audio.play('go');
    this.banner(t('go'), '', 700);
  }

  /** Bottom chips, one per player. fmt(p) returns the value text. */
  bar(players, fmt = () => '') {
    const html = players
      .map((p) => `<div class="chip" style="--c:${p.css}"><span class="dot">${symbolOf(p)}</span><span class="chip-name">${esc(p.name)}</span><span class="chip-val">${fmt(p)}</span></div>`)
      .join('');
    if (html !== this.barCache) {
      this.barEl.innerHTML = html;
      this.barCache = html;
    }
  }

  label(className = 'label') {
    const el = document.createElement('div');
    el.className = className;
    this.labels.appendChild(el);
    return el;
  }

  /** inside: never past the left or right edge of the screen; tidy(at, width): a say in where it ends up (core/hints.js). */
  place(el, pos, camera, inside = false, tidy = null) {
    _v.copy(pos).project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.3 || Math.abs(_v.y) > 1.3) {
      el.style.display = 'none';
      return;
    }
    el.style.display = '';
    // big text ("Help me play") zooms .label elements, and zoom scales their translate too: undo that here
    const z = this.textScale > 1 && el.classList.contains('label') ? this.textScale : 1;
    let x = (((_v.x + 1) / 2) * window.innerWidth) / z;
    if (inside) { const half = el.offsetWidth / 2 + 10; x = Math.min(window.innerWidth - half, Math.max(half, x)); }
    let y = (((1 - _v.y) / 2) * window.innerHeight) / z;
    if (tidy) ({ x, y } = tidy({ x, y }, window.innerWidth / z));
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }

  /**
   * Keep every centred card on the screen: one taller than the screen (a long menu with big text, a small screen) is
   * zoomed down until it fits, never past the text size it asked for (play-test: the island's menu with big text ran
   * off the top and bottom of a 1280x720 screen, its title, Help and the key hints cut off). Called every frame.
   */
  fitPanels() {
    const room = window.innerHeight * 0.96, want = this.textScale || 1;
    for (const el of this.center.children) {
      if (el.style.display === 'none' || !el.offsetParent) continue;
      if (el.classList.contains('list')) { el.style.zoom = ''; continue; } // (the start screen's: as big as the window)
      const cur = parseFloat(el.style.zoom) || want;
      const natural = el.offsetHeight; // (the height at zoom 1, without the pop-in animation's scale)
      if (!natural) continue;
      const z = Math.min(want, room / natural);
      if (Math.abs(z - cur) > 0.01) el.style.zoom = z < want - 0.005 ? z.toFixed(3) : '';
    }
  }

  panel(html, className = 'panel') {
    const el = document.createElement('div');
    el.className = className;
    el.innerHTML = html;
    this.center.appendChild(el);
    return el;
  }

  /**
   * rows: [{ css, name, value, detail, crown }]
   */
  results({ title, subtitle = '', rows = [], footer = '' }) {
    const cards = rows
      .map((r, i) => `
        <div class="result-card" style="--c:${r.css}; animation-delay:${0.15 + i * 0.12}s">
          ${r.crown ? '<div class="crown-badge">★</div>' : ''}
          <img class="result-face" src="${this.faceOf(r.css)}" alt="">
          <div class="result-name">${r.sym ?? symHtml(r.css)}${esc(r.name)}</div>
          <div class="result-value">${esc(r.value)}</div>
          ${r.detail ? `<div class="result-detail">${esc(r.detail)}</div>` : ''}
        </div>`)
      .join('');
    return this.panel(`
      <div class="results-title">${esc(title)}</div>
      ${subtitle ? `<div class="results-sub">${esc(subtitle)}</div>` : ''}
      <div class="results-row">${cards}</div>
      ${footer ? `<div class="results-footer">${footer}</div>` : ''}`, 'panel results');
  }

  /** Colorful circle wipe; calls mid() while the screen is covered. */
  wipe(mid) {
    return new Promise((res) => {
      this.wipeEl.classList.remove('out');
      this.wipeEl.classList.add('in');
      setTimeout(() => {
        mid?.();
        this.wipeEl.classList.remove('in');
        this.wipeEl.classList.add('out');
        setTimeout(() => {
          this.wipeEl.classList.remove('out');
          res();
        }, 450);
      }, 450);
    });
  }
}

export { esc };
