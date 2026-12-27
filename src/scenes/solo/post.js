import { addStrings, t, tFor } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { say } from '../../core/voice.js';
import { PLAYER_COLORS } from '../../core/palette.js';
import { getProfile, soloSaveKey } from '../../core/profiles.js';
import { nameList } from '../../core/coop.js';
import { postOf, othersThan, sendPost, deliverPost, keepPost } from '../../core/post.js';
import { ARCADE, arcadeDef } from '../arcade/defs.js';
import { bestOf } from '../arcade/scores.js';
import { ITEMS, icon } from './items.js';
import { NPC_IDS, npcState, heartsOf } from './npcs.js';
import { count, take } from './save.js';
import { rv } from './today.js';

// The post desk (the mailbox by the cottage, when no letter waits): write to another child on this device, and read what
// they wrote (what is sent and kept: core/post.js). No typing: up to three ready-made lines, some of them with news from
// this very island, then maybe one thing in the envelope. Every line is read aloud as the cursor comes to it.

addStrings({
  en: {
    'post.h.write': '[B] write a letter', 'post.title': 'Who gets a letter?', 'post.to': 'To {name}', 'post.album': 'My photos', 'post.old': 'Old letters',
    'post.words': 'What do you want to say?', 'post.wordsSub': 'up to three things', 'post.next': 'Next', 'post.with': 'Put something in?', 'post.send': 'Send it',
    'post.hint.to': 'Stick: choose · [B]: pick · [C]: close', 'post.hint.words': 'Stick: choose · [B]: say this · [C]: back', 'post.hint.with': 'Stick: choose · [B]: put in, again for one more · [C]: back',
    'post.hint.read': 'Stick: choose · [B]: pick', 'post.hint.old': 'Stick: turn the page · [C]: close',
    'post.sent': 'The letter is on its way to {name}!', 'post.full': '{name} has not opened your last letters yet.', 'post.from': 'Letter from {name}', 'post.sign': '{name}',
    'post.keep': 'Keep it', 'post.answer': 'Write back', 'post.dare': 'A challenge!', 'post.dareText': 'My best in {game} is {n}. Can you beat it?', 'post.darePick': 'Challenge: {game}, {n}',
    'post.won': 'I took your challenge in {game}! You had {old}. I got {n}.', 'post.photo': 'a photo',
    'post.task': 'Beat {name} in {game}: more than {n} (Game Hall)',
    'isl.mail.postHello': 'Ahoy {name}! Did you know that the ferry carries post too? Now that your mailbox is empty, you can write from it to {others}: a letter, something from your bag, a photo, or a challenge. I will see that it gets there. Toot toot!',
    'post.l.hi': 'Hi! I was thinking of you.', 'post.l.play': 'Shall we play on the Party Island today?', 'post.l.build': 'Shall we build something together?', 'post.l.thanks': 'Thank you for playing with me.',
    'post.l.help': 'Thank you for helping me.', 'post.l.well': 'That was really well played!', 'post.l.laugh': 'You made me laugh.', 'post.l.sorry': 'I am sorry. Friends again?',
    'post.l.luck': 'Good luck! I believe in you.', 'post.l.bday': 'Happy birthday!', 'post.l.gift': 'This is for you, just because.', 'post.l.night': 'Sleep well!',
    'post.l.fish': 'I have caught {n} fish here.', 'post.l.crop': 'I have picked {n} crops in my field.', 'post.l.friend': '{who} and I are good friends now.', 'post.l.game': 'Have you tried {game}? I like it.',
  },
  no: {
    'post.h.write': '[B] skriv et brev', 'post.title': 'Hvem skal få brev?', 'post.to': 'Til {name}', 'post.album': 'Bildene mine', 'post.old': 'Gamle brev',
    'post.words': 'Hva vil du si?', 'post.wordsSub': 'opptil tre ting', 'post.next': 'Videre', 'post.with': 'Legge ved noe?', 'post.send': 'Send det',
    'post.hint.to': 'Pinne: velg · [B]: ta denne · [C]: lukk', 'post.hint.words': 'Pinne: velg · [B]: si dette · [C]: tilbake', 'post.hint.with': 'Pinne: velg · [B]: legg ved, en gang til for en til · [C]: tilbake',
    'post.hint.read': 'Pinne: velg · [B]: ta denne', 'post.hint.old': 'Pinne: bla · [C]: lukk',
    'post.sent': 'Brevet er på vei til {name}!', 'post.full': '{name} har ikke åpnet de siste brevene dine ennå.', 'post.from': 'Brev fra {name}', 'post.sign': '{name}',
    'post.keep': 'Ta vare på det', 'post.answer': 'Svar', 'post.dare': 'En utfordring!', 'post.dareText': 'Rekorden min i {game} er {n}. Klarer du å slå den?', 'post.darePick': 'Utfordring: {game}, {n}',
    'post.won': 'Jeg tok utfordringen din i {game}! Du hadde {old}. Jeg fikk {n}.', 'post.photo': 'et bilde',
    'post.task': 'Slå {name} i {game}: mer enn {n} (Spillhallen)',
    'isl.mail.postHello': 'Ohoi {name}! Visste du at ferja tar med post også? Når postkassa di er tom, kan du skrive fra den til {others}: et brev, noe fra sekken, et bilde eller en utfordring. Jeg skal sørge for at det kommer fram. Tuut tuut!',
    'post.l.hi': 'Hei! Jeg tenkte på deg.', 'post.l.play': 'Skal vi spille på Festøya i dag?', 'post.l.build': 'Skal vi bygge noe sammen?', 'post.l.thanks': 'Takk for at du spilte med meg.',
    'post.l.help': 'Takk for at du hjalp meg.', 'post.l.well': 'Det var skikkelig godt spilt!', 'post.l.laugh': 'Du fikk meg til å le.', 'post.l.sorry': 'Unnskyld. Venner igjen?',
    'post.l.luck': 'Lykke til! Jeg har tro på deg.', 'post.l.bday': 'Gratulerer med dagen!', 'post.l.gift': 'Denne er til deg, bare fordi.', 'post.l.night': 'Sov godt!',
    'post.l.fish': 'Jeg har fått {n} fisk her.', 'post.l.crop': 'Jeg har høstet {n} grønnsaker på åkeren min.', 'post.l.friend': '{who} og jeg er gode venner nå.', 'post.l.game': 'Har du prøvd {game}? Jeg liker det.',
  },
});

const CSS = `
.post-who { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
.post-who > div { width: clamp(104px, 11vw, 160px); padding: 12px 8px; border-radius: 18px; background: rgba(138,90,50,.1); text-align: center; font-weight: 700; font-size: clamp(15px, 1.5vw, 22px); }
.post-who > div.on, .post-grid > div.on { background: #ffd84a; box-shadow: 0 3px 0 rgba(43,35,64,.2); }
.post-bean { width: 2.6em; height: 3.1em; margin: 4px auto 10px; border-radius: 48% 48% 44% 44%; background: var(--c); box-shadow: 0 0 0 4px #fff, 0 3px 0 4px rgba(43,35,64,.18); position: relative; }
.post-bean::before, .post-bean::after { content: ''; position: absolute; top: 34%; width: .34em; height: .5em; border-radius: 50%; background: #2b2340; }
.post-bean::before { left: 28%; } .post-bean::after { right: 28%; }
.post-ic { font-size: 2.1em; line-height: 1.5; }
.post-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.post-grid.four { grid-template-columns: repeat(4, 1fr); }
.post-grid > div { position: relative; padding: 6px 14px; border-radius: 12px; background: rgba(138,90,50,.1); font-weight: 600; font-size: clamp(13px, 1.25vw, 19px); display: flex; align-items: center; gap: 8px; min-height: 1.6em; }
.post-grid > div.in::after { content: attr(data-n); position: absolute; right: 8px; top: -6px; min-width: 1.5em; height: 1.5em; line-height: 1.5em; border-radius: 1em; background: #16b874; color: #fff; text-align: center; font-size: .8em; font-weight: 700; }
.post-grid > div.wide { grid-column: 1 / -1; justify-content: center; font-weight: 700; background: rgba(22,184,116,.18); }
.post-grid > div.wide.on { background: #ffd84a; }
.post-grid > div.off { opacity: .45; }
.post-grid.four > div { flex-direction: column; justify-content: center; text-align: center; gap: 2px; padding: 6px; font-size: clamp(11px, 1.05vw, 16px); }
.post-grid.four .isl-ico { width: 2em; height: 2em; } .post-grid.four img { width: 86%; border-radius: 6px; display: block; }
.post-paper { background: #fffdf4; border: 3px solid var(--c); border-radius: 14px; padding: 10px 20px; margin: 0 auto 10px; max-width: 32em; font-size: clamp(16px, 1.6vw, 25px); font-weight: 600; line-height: 1.4; text-align: center; }
.post-paper.small { font-size: clamp(13px, 1.2vw, 18px); padding: 6px 16px; }
.post-paper .sign { margin-top: 4px; text-align: right; font-weight: 700; } .post-paper .sign i { display: inline-block; width: .8em; height: .8em; border-radius: 50%; background: var(--c); margin-right: .35em; }
.post-paper img { display: block; width: min(330px, 46vw); margin: 6px auto; border: 5px solid #fff; border-radius: 6px; box-shadow: 0 3px 0 rgba(43,35,64,.2); transform: rotate(-1.5deg); }
.post-dare { margin: 8px auto 0; padding: 6px 14px; border-radius: 12px; background: #ffe9c9; border: 2px dashed #ff8c42; } .post-dare b { color: #d95f12; }
.post-gift { display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; } .post-gift svg, .post-gift img.isl-ico { width: 2em; height: 2em; transform: none; border: 0; box-shadow: none; margin: 0; }
.post-pick { display: flex; justify-content: center; gap: 14px; } .post-pick span { padding: 4px 22px; border-radius: 999px; background: rgba(138,90,50,.12); font-weight: 700; font-size: clamp(15px, 1.4vw, 21px); }
.post-pick span.on { background: #ffd84a; box-shadow: 0 3px 0 rgba(43,35,64,.2); }
`;

const LINES = ['hi', 'play', 'build', 'thanks', 'help', 'well', 'laugh', 'sorry', 'luck', 'bday', 'gift', 'night'];
const SENDABLE = new Set(['crop', 'gift', 'fish', 'dish', 'produce', 'forage', 'sea', 'treasure', 'crystal', 'seed', 'wood']);
const MOST = 5; // of one thing in an envelope
const css = (i) => PLAYER_COLORS[i]?.css || '#8a5a32';
const lineText = (l) => t(`post.l.${l.k}`, rv(l.v) || {});

/** Everything a letter says, in the language of the moment: [text]. */
export function letterText(L) {
  const out = (L.lines || []).map(lineText);
  if (L.ch) out.push(t('post.dareText', { game: t(`game.${L.ch.key}`), n: L.ch.n }));
  if (L.ans) out.push(t('post.won', { game: t(`game.${L.ans.key}`), n: L.ans.n, old: L.ans.old }));
  return out;
}

export class Post {
  constructor(host) {
    this.host = host;
    if (!document.getElementById('isl-post-style')) { const el = document.createElement('style'); el.id = 'isl-post-style'; el.textContent = CSS; document.head.appendChild(el); }
  }

  get S() { return this.host.save; }
  get me() { return this.host.profile; }
  get P() { return postOf(this.host.game.roster.progress); }
  get others() { return othersThan(this.me?.id); }

  /** Home again: what the others wrote goes into the mailbox; Grumbleton tells about the post once. */
  arrive() {
    const S = this.S;
    deliverPost(this.host.game.roster.progress, S.mail);
    if (!this.P.told && S.intro && S.tut >= 8 && this.others.length) {
      this.P.told = 1;
      S.mail.push({ id: 'postHello', from: 'grumbleton', vars: { others: nameList(this.others.map((p) => p.name)) } });
    }
  }

  /** The oldest open challenge, for the task list. */
  task() {
    const o = this.P.open.find((q) => arcadeDef(q.key));
    return o ? t('post.task', { name: o.name, game: t(`game.${o.key}`), n: o.n }) : null;
  }

  // ---------- writing ----------

  open(to = null) {
    const host = this.host;
    host.mode = 'post';
    this.draft = { to, lines: [], enc: null };
    this.lines = null; // (the news may be new)
    host.game.audio.play('select');
    this.go(to ? 'words' : 'to');
  }

  close() { this.host.hud.setPanel(null); this.host.mode = 'walk'; this.view = null; }

  /** The cells of the view: [{ html, say, wide, n, off, run }]. */
  cells() {
    const S = this.S, D = this.draft, out = [];
    if (this.view === 'to') {
      for (const p of this.others) out.push({ html: `<div class="post-bean" style="--c:${css(p.colorIndex)}"></div>${esc(p.name)}`, say: p.name, run: () => { D.to = p.id; this.go('words'); } });
      if (this.P.got.length) out.push({ html: `<div class="post-ic">💌</div>${esc(t('post.old'))}`, say: t('post.old'), run: () => { this.page = this.P.got.length - 1; this.go('old'); } });
      if (S.photos?.length) out.push({ html: `<div class="post-ic">🖼️</div>${esc(t('post.album'))}`, say: t('post.album'), run: () => { this.view = null; this.host.photo.openAlbum(); } });
    } else if (this.view === 'words') {
      for (const l of this.lines) {
        const at = D.lines.indexOf(l);
        out.push({ html: esc(lineText(l)), say: lineText(l), n: at >= 0 ? at + 1 : 0, run: () => { if (at >= 0) D.lines.splice(at, 1); else if (D.lines.length < 3) D.lines.push(l); else return false; return true; } });
      }
      out.push({ html: esc(`${t('post.next')} ➜`), say: t('post.next'), wide: true, off: !D.lines.length, run: () => (D.lines.length ? (this.go('with'), true) : false) });
    } else if (this.view === 'with') {
      out.push({ html: esc(`✉ ${t('post.send')}`), say: t('post.send'), wide: true, run: () => this.send() });
      for (const e of this.things) {
        const on = D.enc?.e === e;
        out.push({ html: e.html, say: e.say, n: on ? D.enc.n : 0, run: () => {
          if (!on) D.enc = { e, n: 1 };
          else if (e.item && D.enc.n < Math.min(MOST, count(S, e.item))) D.enc.n++;
          else D.enc = null;
          return true;
        } });
      }
    }
    return out;
  }

  go(view) {
    this.view = view; this.i = 0; this.t = 0;
    if (view === 'words') this.lines ||= [...LINES.map((k) => ({ k })), ...this.news()];
    if (view === 'with') this.things = this.enclosures();
    this.build();
    return true;
  }

  /** Lines with news from this island (true ones, never made up). */
  news() {
    const S = this.S, out = [], A = this.host.game.roster.progress.arcade;
    if (S.sea?.caught > 2) out.push({ k: 'fish', v: { n: S.sea.caught } });
    if (S.stats?.harvested > 4) out.push({ k: 'crop', v: { n: S.stats.harvested } });
    const pal = NPC_IDS.map((id) => [id, heartsOf(npcState(S, id))]).sort((a, b) => b[1] - a[1])[0];
    if (pal?.[1] >= 2) out.push({ k: 'friend', v: { who: `@isl.npc.${pal[0]}` } });
    const top = ARCADE.map((g) => [g.key, A?.plays?.[g.key] || 0]).sort((a, b) => b[1] - a[1])[0];
    if (top[1] > 0) out.push({ k: 'game', v: { game: `@game.${top[0]}` } });
    return out;
  }

  /** What could go into the envelope: a challenge they have not beaten yet, photos, things from the bag. */
  enclosures() {
    const S = this.S, mine = this.host.game.roster.progress, out = [];
    let theirs = {};
    try { theirs = JSON.parse(localStorage.getItem(soloSaveKey(this.draft.to)))?.progress || {}; } catch { /* no save yet */ }
    const dares = ARCADE.map((g) => ({ key: g.key, n: bestOf(mine, g.key), at: mine.arcade?.at?.[g.key] || 0 })).filter((d) => d.n > bestOf(theirs, d.key)).sort((a, b) => b.at - a.at).slice(0, 4);
    for (const d of dares) { const text = t('post.darePick', { game: t(`game.${d.key}`), n: d.n }); out.push({ ch: { key: d.key, n: d.n }, say: text, html: `<div style="font-size:1.5em">🏆</div>${esc(text)}` }); }
    for (const p of (S.photos || []).slice(-4).reverse()) out.push({ img: p.img, say: t('post.photo'), html: `<img src="${p.img}" alt="">` });
    const seen = new Set();
    for (const it of S.inv) {
      if (seen.has(it.id) || !SENDABLE.has(ITEMS[it.id]?.kind) || out.length >= 20) continue;
      seen.add(it.id);
      const name = t(`isl.i.${it.id}`);
      out.push({ item: it.id, say: name, html: `${icon(it.id)}${esc(name)} <small>${count(S, it.id)}</small>` });
    }
    return out;
  }

  letter() {
    const D = this.draft, e = D.enc?.e, L = { lines: D.lines };
    if (e?.item) L.item = [e.item, D.enc.n];
    if (e?.img) L.img = e.img;
    if (e?.ch) L.ch = e.ch;
    return L;
  }

  send() {
    const host = this.host, D = this.draft, to = getProfile(D.to), L = this.letter();
    if (!to) { this.close(); return true; }
    if (L.item && count(this.S, L.item[0]) < L.item[1]) { D.enc = null; this.go('with'); return true; }
    if (!sendPost(host.game.roster, this.me, D.to, L)) { host.game.ui.toast(t('post.full', { name: to.name }), 2600); return false; }
    if (L.item) take(this.S, ...L.item);
    this.P.sent++;
    this.close();
    host.markDirty(); host.flush();
    host.game.audio.play('whoosh');
    const at = host.map.mailbox.position;
    host.puffs?.burst(at.clone().setY(at.y + 1.6), 0xffffff, { count: 12, size: 0.2, speed: 3 });
    host.game.ui.toast(t('post.sent', { name: to.name }), 2600);
    return true;
  }

  build() {
    const D = this.draft, V = this.view, P = this.host.player?.p, to = D?.to && getProfile(D.to);
    if (V === 'read' || V === 'old') { this.buildRead(); return; }
    this.list = this.cells();
    this.i = Math.min(this.i, this.list.length - 1);
    const cell = (c, i) => `<div class="${i === this.i ? 'on ' : ''}${c.n ? 'in ' : ''}${c.wide ? 'wide ' : ''}${c.off ? 'off' : ''}" data-n="${c.n || ''}">${c.html}</div>`;
    const grid = this.list.map(cell).join('');
    const title = V === 'to' ? t('post.title') : t('post.to', { name: to?.name || '' });
    const sub = V === 'words' ? `<div class="isl-foot" style="margin:0 0 8px">${esc(t('post.words'))} (${esc(t('post.wordsSub'))})</div>` : V === 'with' ? `${this.paper({ ...this.letter(), name: this.me.name, color: this.me.colorIndex }, true)}<div class="isl-foot" style="margin:0 0 8px">${esc(t('post.with'))}</div>` : '';
    this.host.hud.setPanel(`<h2>${esc(title)}</h2>${sub}<div class="${V === 'to' ? 'post-who' : `post-grid${V === 'with' ? ' four' : ''}`}">${grid}</div><div class="isl-foot">${esc(tFor(P, `post.hint.${V}`))}</div>`);
  }

  /** The letter itself. */
  paper(L, small = false) {
    const lines = (L.lines || []).map((l) => `<div>${esc(lineText(l))}</div>`).join('');
    const ans = L.ans ? `<div>🏆 ${esc(t('post.won', { game: t(`game.${L.ans.key}`), n: L.ans.n, old: L.ans.old }))}</div>` : '';
    const ch = L.ch ? `<div class="post-dare"><b>${esc(t('post.dare'))}</b> ${esc(t('post.dareText', { game: t(`game.${L.ch.key}`), n: L.ch.n }))}</div>` : '';
    const gift = L.item ? `<div class="post-gift">${icon(L.item[0])}${esc(`${L.item[1]} × ${t(`isl.i.${L.item[0]}`)}`)}</div>` : '';
    const img = L.img ? (small ? `<div>🖼️ ${esc(t('post.photo'))}</div>` : `<img src="${L.img}" alt="">`) : '';
    return `<div class="post-paper${small ? ' small' : ''}" style="--c:${css(L.color)}">${lines}${ans}${ch}${gift}${img}<div class="sign"><i></i>${esc(L.name)}</div></div>`;
  }

  // ---------- reading ----------

  /** The letter on top of the pile (island.openLetter). */
  read(r) {
    this.host.mode = 'post';
    this.view = 'read'; this.t = 0; this.i = 0; this.r = r;
    say(`${t('post.from', { name: r.post.name })}. ${letterText(r.post).join(' ')}`, 'narrator');
    this.host.game.audio.play('select');
    this.host.map.mailbox.userData.letter.visible = false;
    this.build();
  }

  buildRead() {
    const old = this.view === 'old', L = old ? this.P.got[this.page] : this.r.post, P = this.host.player?.p;
    const picks = old ? `<div class="isl-foot">${this.page + 1} / ${this.P.got.length}</div>` : `<div class="post-pick">${this.picks.map((k, i) => `<span class="${i === this.i ? 'on' : ''}">${esc(t(`post.${k}`))}</span>`).join('')}</div>`;
    this.host.hud.setPanel(`<h2>${esc(t('post.from', { name: L.name }))}</h2>${this.paper(L)}${picks}<div class="isl-foot">${esc(tFor(P, old ? 'post.hint.old' : 'post.hint.read'))}</div>`);
  }

  get picks() { return getProfile(this.r.post.from) ? ['keep', 'answer'] : ['keep']; }

  /** Put away: the gift goes into the bag, the letter into the box of old letters. */
  done(answer) {
    const host = this.host, L = this.r.post, S = this.S;
    const at = S.mail.indexOf(this.r);
    if (at >= 0) S.mail.splice(at, 1);
    keepPost(host.game.roster.progress, L);
    this.close();
    host.smalltalk.add('letter', { who: L.name });
    if (L.item) host.grant({ items: [L.item] });
    host.markDirty();
    if (answer) this.open(L.from);
    else if (S.mail.length) host.later(0.4, () => host.openLetter());
  }

  // ---------- the stick and the buttons ----------

  update(inp, dt) {
    this.t += dt;
    const au = this.host.game.audio;
    if (this.view === 'read') {
      if (inp.stepX && this.picks.length > 1) { this.i = 1 - this.i; au.play('select'); this.build(); }
      if (this.t > 0.35 && (inp.aPressed || inp.bPressed)) this.done(inp.aPressed && this.i === 1);
      return;
    }
    if (this.view === 'old') {
      const n = this.P.got.length;
      if (inp.stepX) { this.page = (this.page + inp.stepX + n) % n; au.play('select'); this.build(); }
      if (this.t > 0.25 && (inp.aPressed || inp.bPressed)) this.go('to');
      return;
    }
    const cols = this.view === 'to' ? 5 : this.view === 'words' ? 2 : 4;
    if (inp.stepX || inp.stepY) {
      const next = this.step(inp.stepX, -inp.stepY, cols);
      if (next !== this.i) { this.i = next; au.play('select'); this.build(); say(this.list[next].say, 'narrator'); }
    }
    if (this.t < 0.2) return;
    if (inp.bPressed) {
      if (this.view === 'with') { this.draft.enc = null; this.go('words'); } else if (this.view === 'words' && this.others.length + this.P.got.length > 1) { this.draft.lines = []; this.go('to'); } else this.close();
      au.play('select');
      return;
    }
    if (inp.aPressed) {
      const ok = this.list[this.i]?.run();
      au.play(ok === false ? 'bump' : 'pop');
      if (ok && this.view && this.host.mode === 'post') this.build();
    }
  }

  /** One step on the grid: a wide cell is a row of its own. */
  step(dx, dy, cols) {
    const rows = [];
    let row = null;
    this.list.forEach((c, i) => { if (c.wide) { rows.push([i]); row = null; } else { if (!row || row.length >= cols) rows.push(row = []); row.push(i); } });
    let r = rows.findIndex((q) => q.includes(this.i)), c = rows[r].indexOf(this.i);
    if (dx) { c = Math.max(0, Math.min(rows[r].length - 1, c + dx)); this.col = c; return rows[r][c]; }
    r = (r + Math.sign(dy) + rows.length) % rows.length;
    return rows[r][Math.min(rows[r].length - 1, rows[r].length > 1 ? this.col ?? c : 0)];
  }
}
