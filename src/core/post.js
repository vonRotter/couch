import { listProfiles, getProfile, soloSaveKey } from './profiles.js';

// Post between the children on this device (the owner's choice: letters, gifts, and challenges arrive in the mailbox; nobody
// walks on another child's island or changes anything there). A letter is ready-made words (never free text), and maybe
// one thing with it: something from the bag, a photo, or a challenge (a high score to beat). It is written into the other
// child's own save (progress.post.in) and lands in their island's mailbox the next time they are home (solo/post.js).
// Beating a challenge sends word back by itself.
//
// progress.post = { in: [letter], open: [{ from, name, key, n }], got: [letter], sent: n, beaten: n, told: 1 }
// letter = { from, name, color, day, lines: [{ k, v }], item: [id, n], img, ch: { key, n }, ans: { key, n, old } }

const WAITING = 5; // letters from one child that may lie unopened
const KEEP = 12; // letters kept in the box of old letters
const KEEP_IMG = 4; // ...the newest ones with their photo

export function postOf(progress) {
  const P = (progress.post && typeof progress.post === 'object') ? progress.post : (progress.post = {});
  for (const k of ['in', 'open', 'got']) if (!Array.isArray(P[k])) P[k] = [];
  P.sent ||= 0; P.beaten ||= 0;
  return P;
}

/** The other children on this device. */
export const othersThan = (id) => listProfiles().filter((p) => p.id !== id);

/** Post a letter. False (and nothing sent) when that child has a pile from you already, or is gone. */
export function sendPost(roster, me, toId, letter) {
  if (!me || !getProfile(toId) || toId === me.id) return false;
  let ok = false;
  roster.editSave(soloSaveKey(toId), (progress) => {
    const P = postOf(progress);
    if (P.in.filter((l) => l.from === me.id).length >= WAITING && !letter.ans) return;
    P.in.push({ from: me.id, name: me.name, color: me.colorIndex ?? 0, day: Date.now(), ...letter });
    ok = true;
  });
  return ok;
}

/** The letters that wait, into the mailbox. Challenges are open from now on (a new one at the same game replaces the old). */
export function deliverPost(progress, mail) {
  const P = postOf(progress);
  for (const L of P.in) {
    mail.push({ id: 'friend', from: 'profile', post: L });
    if (L.ch) { P.open = P.open.filter((o) => o.from !== L.from || o.key !== L.ch.key); P.open.push({ from: L.from, name: L.name, key: L.ch.key, n: L.ch.n }); }
  }
  const n = P.in.length;
  P.in = [];
  return n;
}

/** Read: into the box of old letters. */
export function keepPost(progress, L) {
  const P = postOf(progress);
  P.got.push(L);
  while (P.got.length > KEEP) P.got.shift();
  P.got.slice(0, -KEEP_IMG).forEach((l) => { delete l.img; });
}

/** A new score at a game: the challenges it beats are answered. Returns the names of the children who get word. */
export function answerChallenges(roster, me, key, score) {
  const P = roster.progress?.post;
  if (!me || !P?.open?.length) return [];
  const beaten = P.open.filter((o) => o.key === key && score > o.n);
  if (!beaten.length) return [];
  P.open = P.open.filter((o) => !beaten.includes(o));
  P.beaten = (P.beaten || 0) + beaten.length;
  for (const o of beaten) sendPost(roster, me, o.from, { lines: [], ans: { key, n: score, old: o.n } });
  roster.save();
  return beaten.map((o) => o.name);
}
