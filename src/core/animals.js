// Who everybody is: one of ten animals or five little monsters, the same one in the living room (scenes/room/look.js builds it in clothes) and
// in every game (character.js builds it small and round). A profile keeps a number into KINDS (profile.look.kind), so
// new animals go last.

export const KINDS = ['fox', 'bear', 'rabbit', 'cat', 'frog', 'dog', 'panda', 'penguin', 'mouse', 'dragon', 'cyclops', 'bleep', 'yeti', 'triclops', 'troll'];
const ANIMALS = 10; // (who has not chosen gets one of these)

/** Each animal's own colours: fur, the pale parts, and the dark ones. */
export const COAT = {
  fox: { fur: 0xe8823c, pale: 0xfff3e2, dark: 0x3d2c2c },
  bear: { fur: 0x9a6a45, pale: 0xe2b98e, dark: 0x4a2f20 },
  rabbit: { fur: 0xe9ddd0, pale: 0xffffff, dark: 0xf3b3b0 },
  cat: { fur: 0x77788c, pale: 0xfff3e2, dark: 0x4b4a5c },
  frog: { fur: 0x86c65a, pale: 0xe3efb0, dark: 0x3c6a30 },
  dog: { fur: 0xd9a766, pale: 0xfff1dc, dark: 0x7a4b2c },
  panda: { fur: 0xf6f1ea, pale: 0xffffff, dark: 0x34303a },
  penguin: { fur: 0x3c4660, pale: 0xfdf8ef, dark: 0xf2a23a },
  mouse: { fur: 0xb3aaa6, pale: 0xf7ece4, dark: 0xf0a9ae },
  dragon: { fur: 0x4fae8b, pale: 0xf3e3a4, dark: 0xe8823c },
  cyclops: { fur: 0x9b72dc, pale: 0xfff0d8, dark: 0x6a46a6 },
  bleep: { fur: 0x52cbb0, pale: 0xffe27a, dark: 0x2b8a80 },
  yeti: { fur: 0xa9d3f2, pale: 0xf4fbff, dark: 0x5b87bd },
  triclops: { fur: 0xf58a5c, pale: 0xffe0b4, dark: 0xc25334 },
  troll: { fur: 0x8f9f57, pale: 0xfff0d8, dark: 0x5a4636 },
};

/** Dyed fur to choose from at the mirror; the first is the animal's own. */
export const COATS = [null, 0xfff1dc, 0xd9a766, 0x9a5a34, 0x5b4034, 0x3a3742, 0xa9a5ad, 0xe07a5a, 0xf0a9b8, 0x8fb9dd, 0xa994d6, 0x86c9a4];

/** A number of a profile's own, always the same for that profile. */
export function hashOf(prof) {
  let h = 7;
  for (const c of String(prof?.id || prof?.name || 'x')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** The animal a profile is: the one chosen at the mirror, or (nothing chosen yet) one of its own. */
export function kindOf(prof) {
  const k = prof?.look?.kind;
  return KINDS[Number.isInteger(k) && KINDS[k] ? k : (hashOf(prof) >>> 3) % ANIMALS];
}

/** Monsters have big white eyes: [x, y, radius] for each, on a head of radius 1 with its middle at 0. */
export const BIG_EYES = {
  cyclops: [[0, 0.17, 0.44]], bleep: [[-0.37, 0.18, 0.31], [0.37, 0.18, 0.31]], yeti: [[-0.33, 0.12, 0.25], [0.33, 0.12, 0.25]],
  triclops: [[-0.5, 0.06, 0.23], [0, 0.36, 0.27], [0.5, 0.06, 0.23]], troll: [[-0.35, 0.16, 0.22], [0.35, 0.16, 0.22]],
};
const GUESTS = ['fox', 'cyclops', 'rabbit', 'yeti', 'frog', 'bleep'];

/** For Character: { kind, coat } of a profile, or of a guest (their animal goes with their colour). */
export const animalOf = (prof, colorIndex = 0) => (prof ? { kind: kindOf(prof), coat: COATS[prof.look?.coat] ?? null } : { kind: GUESTS[colorIndex % GUESTS.length], coat: null });
/** The colours of an animal in a coat: dyed fur keeps the animal's pale and dark parts. */
export const coatOf = ({ kind, coat }) => (coat === null || coat === undefined ? COAT[kind] : { ...COAT[kind], fur: coat });
