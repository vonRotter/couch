// The page that holds a guest game from another site (visit.html?game=tenning&lang=no&return=...): the game's own page in a frame,
// with a bar over it that leads back to where it was opened (its site knows nothing about ours, so it has no way back itself).
// Only the games listed in core/guestlink.js OUTSIDE open here, never an address from the link. The other site gets no
// profile, no name and no referrer; it can use a controller, sound and the full screen, but not lead this page away.
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import { OUTSIDE } from './core/guestlink.js';
import { safeBack } from './core/link.js';

const TEXT = {
  en: { home: '← Back', pad: 'Controller: hold Select to go back', own: 'Open in its own window', none: 'There is no game here.' },
  no: { home: '← Tilbake', pad: 'Kontroller: hold inne Select for å gå tilbake', own: 'Åpne i eget vindu', none: 'Det er ikke noe spill her.' },
};
const NAMES = { tenning: 'Tenning' };
const HOLD = 1.2; // seconds of Select (a tap is the game's own)

const q = new URLSearchParams(location.search), lang = q.get('lang') === 'no' ? 'no' : 'en', T = TEXT[lang];
const key = q.get('game'), game = Object.hasOwn(OUTSIDE, key || '') ? OUTSIDE[key] : null;
const $ = (id) => document.getElementById(id);
const home = () => { location.href = safeBack(q.get('return')) || './#solo'; };

document.documentElement.lang = lang;
$('home').textContent = T.home;
$('home').addEventListener('click', home);
const bar = document.createElement('i');
$('home').append(bar);

if (game) {
  document.title = NAMES[key];
  document.body.style.setProperty('--c', game.css);
  $('name').textContent = NAMES[key];
  $('own').textContent = T.own;
  $('own').href = game.url;
  const f = document.createElement('iframe');
  f.title = NAMES[key];
  f.allow = 'gamepad; autoplay; fullscreen';
  f.referrerPolicy = 'no-referrer';
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock allow-popups');
  f.src = game.url;
  f.addEventListener('load', () => f.focus()); // the keys go to the game at once
  $('at').append(f);
} else {
  const p = document.createElement('p');
  p.textContent = T.none;
  $('at').append(p);
  $('own').remove();
}

let held = 0, last = performance.now();
(function tick(now = last) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((g) => g?.connected);
  $('pad').textContent = game && pads.length ? T.pad : '';
  held = pads.some((g) => g.buttons[8]?.pressed) ? held + dt : 0;
  bar.style.width = `${Math.min(1, held / HOLD) * 100}%`;
  if (held >= HOLD) { home(); return; }
  requestAnimationFrame(tick);
})();
