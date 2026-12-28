// Moves one of Couch's built-in games into a repo of its own: node moveout.mjs <config.mjs>
import fs from 'fs'; import path from 'path';
const C = (await import(path.resolve(process.argv[2]))).default;
const S = path.join(import.meta.dirname, '../..'), T = path.join(import.meta.dirname, 'tpl'), O = path.resolve(S, '..', C.repo);
const TPL = { 'core/couch.js': 'couch.js', 'core/minigame.js': 'minigame.js', 'core/profiles.js': 'profiles.js', 'core/roster.js': 'roster.js', 'core/shell.js': 'shell.js' };
const out = new Map(); // rel (to src) -> text
const must = (s, a, b, w) => { if (!(a instanceof RegExp ? a.test(s) : s.includes(a))) throw new Error(`not found in ${w}: ${a}`); return s.replace(a, b); };
const patch = {
  'core/assist.js': (s) => {
    s = must(s, "import { report as passportReport } from './passport.js';\n", '', 'assist');
    return must(s, /\n[^\n]*passportReport\(scene, 'overcame'[^\n]*/, '', 'assist');
  },
  'core/assistmenu.js': (s) => { // the island's graphics page stays with the island
    s = must(s, "import { EFFECTS } from './gfx.js';\n", '', 'am');
    s = s.split('\n').filter((l) => !/^\s*'(assist\.gfx|gfx\.)/.test(l)).join('\n');
    s = must(s, "'tutorials', 'gfx', 'buttons'", "'tutorials', 'buttons'", 'am');
    s = must(s, /\/\/ the Graphics page[^\n]*\nconst GFX_ROWS[^\n]*\n/, '', 'am');
    s = must(s, "new Set(['gfx', 'buttons', 'done'])", "new Set(['buttons', 'done'])", 'am');
    s = must(s, /\n\s*case 'gfx':[^\n]*/, '', 'am');
    s = must(s, /\n[^\n]*this\.renderGfx\(\); return; \}/, '', 'am');
    s = must(s, /\n[^\n]*if \(this\.page === 'gfx'\) \{ const k[^\n]*/, '', 'am');
    s = must(s, /\n[^\n]*this\.updateGfx\(d, back\)[^\n]*/, '', 'am');
    s = must(s, /\n[^\n]*if \(k === 'gfx'\)[^\n]*/, '', 'am');
    s = must(s, /  \/\/ -+ the graphics page[\s\S]*?(?=  \/\/ -+ the buttons page)/, '', 'am');
    return must(s, /\n[^\n]*passportAssist[^\n]*/, '', 'am');
  },
  'core/ui.js': (s) => must(s, '  /** Colorful circle wipe;', `  /** The game opens out of the wipe Couch closed with. */
  open() {
    this.wipeEl.classList.add('out');
    setTimeout(() => this.wipeEl.classList.remove('out'), 450);
  }

  /** Colorful circle wipe;`, 'ui'),
  'core/voice.js': (s) => s.replace(/Off by default on the shared island, on\n\/\/ by default for new solo profiles; V toggles it\. Stays quiet/, 'A choice of each\n// profile, changed in the pause menu. Stays quiet').replace('B switches characters to babble', 'They can also babble'),
  ...C.patch,
};
const WORDS = [
  ["so a child's settings follow them to their own\n// island and to the shared island. Guests, the shared island and the start screen use the device default\n// (localStorage 'couch-party.assist', editable from the shared island's menu).", "so a child's settings follow them from\n// Couch and to every other game. Guests use the device default (localStorage 'couch-party.assist')."],
  [/On a profile's own island that is\n\/\/ the profile's choice; on the shared island the most help[^\n]*\n\/\/ text, outlines if anyone wants them\), starting from the device default\./, "With one player that is\n// their choice; with several, the most help anyone playing asked for."],
  ["the solo profile's on its own island, else the device", "the profile's when one is playing, else the device"],
  ["(guests, the shared island, the start screen)", "(guests)"],
  ["main.js modals", "shell.js modals"], ["(main.js re-applies", "(shell.js re-applies"],
  ["Opened from the pause menu in every game, the solo island's menu and the shared island's menu ([C]).", "Opened from the pause menu."],
  ["'Third button (use on your island)'", "'Third button'"], ["'Tredje knapp (bruk på øya di)'", "'Tredje knapp'"],
  [" (the solo island's menu: \"Skip the farming steps\")", ""], ["guests and the shared island use the device default", "guests use the device default"],
  ["on a profile's own island that profile; else", "one profile playing: that one; else"], ["a main.js modal", "a shell.js modal"],
];
for (const f of ['core/assist.js', 'core/assistmenu.js', 'core/tutorial.js']) { const old = patch[f] || ((s) => s); patch[f] = (s, m) => WORDS.reduce((a, [x, y]) => a.replace(x, y), old(s, m)); }
const load = (rel) => {
  if (C.own?.[rel]) return C.own[rel]; // (written for the new repo)
  let s = TPL[rel] ? fs.readFileSync(path.join(T, TPL[rel]), 'utf8') : fs.readFileSync(path.join(S, 'src', rel), 'utf8');
  if (patch[rel]) s = patch[rel](s, must);
  return s;
};
const stack = ['core/shell.js', ...C.entry, ...(C.extra || [])];
while (stack.length) {
  const rel = stack.pop();
  if (out.has(rel)) continue;
  const s = load(rel);
  out.set(rel, s);
  for (const m of s.matchAll(/(?:from|import\(|import)\s*['"](\.[^'"]+\.js)['"]/g)) stack.push(path.normalize(path.join(path.dirname(rel), m[1])));
}
out.set('main.js', C.main);

// ---- texts: only the ones used
const i18n = out.get('core/i18n.js');
const all = () => [...out].filter(([k]) => k !== 'core/i18n.js').map(([, v]) => v).join('\n') + i18n.slice(i18n.indexOf('const DICTS'));
const src = all();
const quoted = new Set([...src.matchAll(/['"`]([a-zA-Z][\w.]*)['"`]/g)].map((m) => m[1]));
const pre = [...src.matchAll(/`([a-zA-Z][\w]*\.(?:[\w]+\.)*[\w]*)\$\{/g)].map((m) => m[1]);
const cut = (name) => { const a = i18n.indexOf(`const ${name} = {`), b = i18n.indexOf('\n};', a) + 3; return [a, b, new Function(`${i18n.slice(a, b)}; return ${name};`)()]; };
const [a1, b1, en] = cut('en'), [a2, b2, no] = cut('no');
const keep = (d) => Object.entries(d).filter(([k]) => quoted.has(k) || pre.some((p) => k.startsWith(p)));
const q = (s) => (s.includes("'") ? JSON.stringify(s) : `'${s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n')}'`);
const dict = (n, d) => `const ${n} = {\n${keep(d).map(([k, v]) => `  '${k}': ${q(v)},`).join('\n')}\n};`;
out.set('core/i18n.js', (i18n.slice(0, a1) + dict('en', en) + i18n.slice(b1, a2) + dict('no', no) + i18n.slice(b2)).replace('// The learning games are Norwegian in both modes.\n', ''));

// ---- voices: only this game's characters
let v = out.get('core/voices.js');
if (v) {
  const a = v.indexOf('export const SPEAKERS = {'), b = v.indexOf('\n};', a);
  const lines = v.slice(a, b).split('\n').filter((l, i) => i === 0 || /^\s*narrator:/.test(l) || C.voices.some((p) => l.trim().startsWith(`'${p}`)));
  out.set('core/voices.js', v.slice(0, a) + lines.join('\n') + v.slice(b));
}

// ---- style: only the rules whose classes are used
const css = fs.readFileSync(path.join(S, 'src/style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const text = [...out.values()].join('\n');
const rules = []; let d = 0, from = 0;
for (let i = 0; i < css.length; i++) { if (css[i] === '{') d++; else if (css[i] === '}' && --d === 0) { rules.push(css.slice(from, i + 1).trim()); from = i + 1; } }
const word = (c) => new RegExp(`(?<![\\w-])${c}(?![\\w-])`).test(text);
const usedSel = (sel) => [...sel.matchAll(/\.([a-zA-Z][\w-]*)/g)].every((m) => word(m[1]));
let kept = rules.map((r) => {
  const head = r.slice(0, r.indexOf('{'));
  if (head.trim().startsWith('@') || !head.includes('.')) return r;
  const sels = head.split(/,(?![^(]*\))/).filter(usedSel);
  return sels.length ? `${sels.map((x) => x.trim()).join(',\n')} ${r.slice(r.indexOf('{'))}` : null;
}).filter(Boolean);
const body = kept.join('\n') + text;
kept = kept.filter((r) => { const m = r.match(/^@keyframes ([\w-]+)/); return !m || body.split(m[1]).length > 2; });
out.set('style.css', kept.join('\n') + `
.pause-item.set { display: flex; justify-content: space-between; gap: 14px; }
.panel.pause .pause-list { width: min(400px, 84vw); gap: 7px; }
.pause-who { font-weight: 600; opacity: 0.75; font-size: clamp(14px, 1.4vw, 21px); }
`);

// ---- write
const w = (rel, s) => { const f = path.join(O, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
for (const [k, s] of out) w(`src/${k}`, s);
w('.github/workflows/pages.yml', fs.readFileSync(path.join(T, 'pages.yml')));
w('.gitignore', 'node_modules\ndist\n.DS_Store\n');
w('vite.config.js', `import { defineConfig } from 'vite';\n\n// Relative base so the build works from any GitHub Pages sub-path.\nexport default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200 } });\n`);
const pkg = JSON.parse(fs.readFileSync(path.join(S, 'package.json')));
pkg.name = C.repo; pkg.scripts.test = 'node tests/run.mjs';
w('package.json', JSON.stringify(pkg, null, 2) + '\n');
const lock = JSON.parse(fs.readFileSync(path.join(S, 'package-lock.json')));
lock.name = C.repo; lock.packages[''].name = C.repo;
w('package-lock.json', JSON.stringify(lock, null, 2) + '\n');
w('index.html', `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${C.title}</title>
    <link rel="icon" href="data:image/svg+xml,${encodeURIComponent(C.icon)}" />
  </head>
  <body>
    <div id="app"></div>
    <div id="ui"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
`);
for (const [k, s] of Object.entries(C.files || {})) w(k, s);
for (const f of ['helper.mjs', 'run.mjs', 'strings.test.mjs', 'shell.test.mjs']) w(`tests/${f}`, fs.readFileSync(path.join(T, 'tests', f), 'utf8').replaceAll('__GAME__', C.repo).replaceAll('__KEY__', C.key));
for (const [k, fn] of Object.entries(C.tests || {})) w(`tests/${k}`, fn(fs.readFileSync(path.join(S, 'tests', C.testsFrom?.[k] || `games/${k}`), 'utf8'), must));
const n = [...out.values()].reduce((a, s) => a + s.split('\n').length, 0);
console.log(`${out.size} files, ${n} lines; texts en ${keep(en).length}/${Object.keys(en).length} no ${keep(no).length}; css rules ${kept.length}/${rules.length}`);
console.log([...out.keys()].sort().join(' '));
