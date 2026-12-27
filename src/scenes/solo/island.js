import * as THREE from 'three';
import { timingScale } from '../../core/assist.js';
import { wantsTutorial, markTutorial } from '../../core/tutorial.js';
import { BaseScene } from '../../core/scene.js';
import { Character } from '../../core/character.js';
import { toon, basic } from '../../core/palette.js';
import { addLights } from '../../core/world.js';
import { t, tFor, cap } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { say as speak, voiceOn, hasVoice, babbleMode } from '../../core/voice.js';
import { ProfilePicker } from '../../core/profiles.js';
import { setPadLayout } from '../../core/input.js';
import { Emotes, NO_INPUT } from '../../core/emotes.js';
import { SKYHOP_LEVELS } from '../skyhop-levels.js';
import './strings.js';
import './strings2.js';
import './strings3.js';
import './strings4.js';
import './strings5.js';
import './strings6.js';
import './strings7.js';
import './strings8.js';
import { BATTLE_COUNT, ISLANDS as BREACH_ISLANDS } from '../breach/levels.js';
import { Ranch } from './animals.js';
import { Builder } from './build.js';
import { Seasons } from './seasons.js';
import { now, hourOf, since, loadIsland, count, owns, give, take, held as heldOf, freeSlot, fixSlots, HOTBAR, MIN, HOUR, needList } from './save.js';
import { ITEMS, CROPS, TOOLS, isGift, shopStock, icon, setPictures, inSeason } from './items.js';
import { FISH, FISH_IDS, RECIPES, SEA, NIGHT_FINDS, seaModel, makeDish, hasSeaModel } from './sea.js';
import { thumb } from './thumbs.js';
import { Fishing } from './fishing.js';
import { Cafe } from './cafe.js';
import { DiveScene } from './dive.js';
import { IslandMap, heightAt, slopeAt, riverDist, SEA_Y, DIVE_BOAT, CAFE, HOME, FIELD, BIN, MAILBOX, STORE, HALL, GUESTHOUSE, BRIDGE, ROCKFALL, BRANCHES, FINDS, PLACES, SPREAD, FERRY } from './map.js';
import { POND } from './hopdata.js';
import './strings12.js';
import { Farm, tileAt, tileCenter, stageOf, minutesLeft, FIELDS, cropNight } from './farm.js';
import { Homes, makeHomeMats } from './homes.js';
import { FriendsBook } from './friends.js';
import { Journal } from './journal.js';
import { CrabCare } from './crabs.js';
import './strings9.js';
import './strings10.js';
import { ZipZap } from './zipzap.js';
import { BagUi } from './bagui.js';
import { makeZipZap } from './models8.js';
import { NPCS, NPC_IDS, npcState, heartsOf, scheduleNow, taste, canTalkBonus, canGift, makeNpcModel, PTS_PER_HEART, MAX_HEARTS, TALK_PTS, GIFT_PTS } from './npcs.js';
import { IslandHud } from './hud.js';
import { Life } from './life.js';
import { SEASON_ICON, dayKey, dayRand, dayIndex } from './calendar.js';
import { ToastQueue } from './toasts.js';
import { Greenhouse, greenhouseTask } from './greenhouse.js';
import { TrophyShelf, isTrophy } from './shelf.js';
import { Museum } from './museum.js';
import { Isle2 } from './isle2.js';
import { Photo } from './photo.js';
import { Tournament } from './contest.js';
import { Story } from './story.js';
import { Asks, askList } from './asks.js';
import { LightTop } from './lighttop.js';
import { mesh, box, sph, makeDeco, makeBranch, makeSign } from './models.js';
import { Hops } from './hops.js';
import { HallArcade } from './arcade.js';
import { Puzzles } from './puzzles.js';
import { Surprises } from './surprise.js';
import { TodayBoard, rv } from './today.js';
import './strings14.js';
import { Village } from './village.js';
import { Sites } from './sites.js';
import { OtherWorlds } from './worlds.js';
import { IslandEvents } from './events.js';
import { musicFor, ambienceFor } from './soundscape.js';
import { Robot } from './robot.js';
import { Odd } from './odd.js';
import { EventLock } from './lock.js';
import { IslandGames } from './games.js';
import { Play } from './play.js';
import { FestGame } from './festgame.js';
import { SeeThrough } from './seethrough.js';
import { Ferry, deliverCoopMail, coopMailVars, coopBadgeGifts } from './ferry.js';
import { Post } from './post.js';
import { SmallTalk } from './smalltalk.js';
import { School } from './school.js';
import { IslandAtlas } from './atlas.js';
import { PassportBook } from './passport.js';
import { Coach } from './coach.js';
import { syncProfile } from '../../core/passport.js';
import { OUTSIDE } from '../../core/guestlink.js';
import { IslandLook } from './gfxlook.js';

// The solo island: a little farming town that is also the menu to the solo games.
// One player (with the profile's name, color and hat). Games are PLACES you walk to; some open through
// island play (fix the bridge, clear the rockfall, befriend Mumble). Crops grow in real time, the light
// follows the real clock, and the townsfolk keep their own daily routines. Saved per profile in
// roster.progress.island (see save.js). Tests can shift the clock with window.__islandTimeOffset (ms).

const SPEED = 6.2;
const PR = 0.42;
const CAM_UP = 14.8, CAM_BACK = 13; // a little higher up (a more top-down view) and never closer than before (12.5 / 13)
const HALL_UP = 5.6, HALL_BACK = 7.6, HALL_LOOK = 1.6; // inside the Game Hall or the Guest House: lower and closer, so the cabinets' emblems and the doors' views read (the roof hides)
// the open-fronted buildings you walk into without a door: their floor, and where the name floats
const ROOMS = [
  { id: 'hall', name: 'isl.hall', x: HALL.x, z: HALL.z, hw: 5.4, z0: HALL.z + 2.6 - HALL.d, z1: HALL.z + 2.6, tag: [5.6, 2.8] },
  { id: 'guesthouse', name: 'isl.guesthouse', x: GUESTHOUSE.x, z: GUESTHOUSE.z, hw: GUESTHOUSE.w / 2, z0: GUESTHOUSE.z - GUESTHOUSE.d / 2, z1: GUESTHOUSE.z + GUESTHOUSE.d / 2 + 0.1, tag: null }, // (its name is on its sign)
];
// the menu ([MENU]: Esc or Start, Q too): keep playing, the other ways to play, and the settings a gamepad has no key for
// 'island' is "Play together" (the shared island, like the Party Pier ferry); the story is a place there now
const MENU = ['resume', 'deco', 'island', 'solo', 'assist', 'voice', 'chars', 'sound', 'music', 'amb', 'lang', 'help']; // assist: Help me play // (sound: M is the map here)
// panels where Esc closes (it arrives as their [C]); anywhere else that is not walking it pauses (freezePause)
const ESC_BACK = new Set(['bag', 'zzbench', 'shop', 'letter', 'cook', 'bench', 'shelf', 'deco', 'museum', 'album', 'board', 'journal', 'crabs', 'today', 'mystery', 'school', 'pier', 'photo', 'scope', 'post']);
const BRIDGE_WOOD = 10;
const FARM_OBJS = ['sprinkler', 'scarecrow'];
const SELLABLE = new Set(['crop', 'fish', 'sea', 'treasure', 'dish', 'produce', 'crystal', 'forage']);
const PARTY = [0xff5d73, 0xffc93c, 0x3ddc97, 0x4cc9f0, 0x9b5de5];
const BRANCH_RESPAWN = 15 * MIN;
const NPC_SPEED = 2.6;
const TALK_R = 2.0;
const DOOR_R = 1.9;
const CAB_R = 1.2; // a Game Hall cabinet or a Guest House door (the nearest one: the cabinets stand 1.1 apart)
// The solo island's buttons: [A] jumps, [B] is the one "use" button (tools, talking, picking up, going in),
// [C] is back in panels. Keyboard: Space / E / Q, Esc opens the menu (Q too), Tab the bag, F the journal, 1-9 the
// hotbar. Gamepad (padLayout 'island', input.js): A jumps, X uses, B is back (it never picks), Start opens
// the menu, the D-pad picks the hotbar slot (left/right), opens the bag (up) and the journal (down).
const JUMP_V = 7.4, GRAVITY = 26; // a bean hop: about a meter high, 0.57 s and 3.5 m in the air
const ZZ_SCALE = 0.8; // the Zip-Zap in the hand: about half the bean's height (it was 1.55, longer than the bean)
const SNAP = 0.3; // walking down a slope or a small step keeps your feet on the ground (more: you fall)
const SLIDE = 1.6, SLIDE_V = 5; // ground steeper than this (a cliff face) has no foothold: you slide down it, this fast

// (The trophy garden between the farm and the square is gone: the greenhouse stands there, and game trophies
// have a shelf in the cottage now: shelf.js. Other decorations arrive in the yard by the cottage: build.js.)

// Signs you can read with [B].
const SIGNS = [
  { x: BRIDGE.x + BRIDGE.len / 2 + 1.0, z: BRIDGE.z + 2.0, key: 'isl.sign.bridge', bridge: true },
  { x: -5.2, z: 40.6, key: 'isl.sign.cafe', key2: 'isl.sign.cafe2', when: (S) => S.cafe.repaired },
  { x: -2, z: 42.6, key: 'isl.sign.dive2' },
  { x: -7.6, z: 4.2, key: 'isl.sign.barn', key2: 'isl.sign.barn2', when: (S) => S.unlocks.barn },
];

// Day and night from the real clock: [hour, look].
const NIGHT = { hemi: 0x7a88d8, ground: 0x3a4070, hi: 0.8, sun: 0x9fb4ff, si: 0.5, fog: 0x1c2550, water: 0x3a6aa8, night: 1 };
const DAY = { hemi: 0xffffff, ground: 0x9ad48a, hi: 1.45, sun: 0xfff2dd, si: 1.85, fog: 0xbfeeff, water: 0x56c6f0, night: 0 };
const SKY = [
  [0, NIGHT], [4.6, NIGHT],
  [6, { hemi: 0xffb08a, ground: 0x6a7a8a, hi: 1.0, sun: 0xffa070, si: 1.0, fog: 0xffb89a, water: 0x5aa8d8, night: 0.45 }],
  [8, DAY], [16.5, DAY],
  [18.5, { hemi: 0xffc59a, ground: 0x8a8a7a, hi: 1.2, sun: 0xff9a5a, si: 1.35, fog: 0xffb48a, water: 0x58a8d8, night: 0.2 }],
  [20, { hemi: 0x9a8ad0, ground: 0x4a4070, hi: 0.85, sun: 0xb090ff, si: 0.7, fog: 0x4a3a7a, water: 0x3a6aaa, night: 0.7 }],
  [21.5, NIGHT], [24, NIGHT],
];
const _ca = new THREE.Color(), _cb = new THREE.Color();
function skyAt(h) {
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1][0] <= h) i++;
  const [h0, a] = SKY[i], [h1, b] = SKY[i + 1];
  const k = h1 > h0 ? THREE.MathUtils.clamp((h - h0) / (h1 - h0), 0, 1) : 0;
  const col = (key) => _ca.set(a[key]).lerp(_cb.set(b[key]), k).getHex();
  return { hemi: col('hemi'), ground: col('ground'), sun: col('sun'), fog: col('fog'), water: col('water'), hi: a.hi + (b.hi - a.hi) * k, si: a.si + (b.si - a.si) * k, night: a.night + (b.night - a.night) * k };
}

const BREACH_ISLAND1 = BREACH_ISLANDS[0].battles.length; // Bean Brigade: Clover Isle cleared

/** Rewards the games send by mail, from the profile's game progress. */
function gameRewards(p) {
  const out = [];
  const lh = p.lighthouse || {};
  if (lh.crystals > 0) out.push({ id: 'lh1', from: 'lh', items: [['pumpkinSeed', 2]], deco: 'lhLamp' });
  if (lh.flags?.finale) out.push({ id: 'lh2', from: 'lh', items: [['starfruitSeed', 1]], deco: 'lhTrophy' });
  if (lh.crystals > 0) out.push({ id: 'lhc1', from: 'lh', items: [['lampCrystal', 1]] }); // milestone B3: for the museum
  const adv = p.adventure || {};
  if (adv.done) out.push({ id: 'adv1', from: 'adv', items: [['strawberrySeed', 3]], deco: 'flag' });
  if (adv.done2) out.push({ id: 'adv2', from: 'adv', items: [['tomatoSeed', 3]], coins: 100 });
  if (adv.done3) out.push({ id: 'adv3', from: 'adv', items: [['strawberrySeed', 3]], deco: 'bigPudding' }); // the whole story
  const dh = p.duckhunt || {};
  if (dh.best > 0) out.push({ id: 'duck1', from: 'duck', deco: 'duckTrophy', coins: 20 });
  if (dh.bestRound >= 5) out.push({ id: 'duck2', from: 'duck', deco: 'duckGold' });
  const hop = p.skyhop || 0;
  if (hop >= 1) out.push({ id: 'hop1', from: 'hop', items: [['cornSeed', 2]], deco: 'kite' });
  if (hop >= SKYHOP_LEVELS.length) out.push({ id: 'hop2', from: 'hop', deco: 'hopTrophy' });
  if (p.castleCampaign?.won?.some(Boolean)) out.push({ id: 'castle1', from: 'castle', items: [['pumpkinSeed', 1]], deco: 'banner' });
  const gs = (p.guides?.stars || []).reduce((a, b) => a + (b || 0), 0);
  if (gs >= 3) out.push({ id: 'guides1', from: 'guides', items: [['radishSeed', 5]], deco: 'statue' });
  const br = p.breach || {};
  if (br.bestBattles >= BREACH_ISLAND1) out.push({ id: 'breach1', from: 'breach', deco: 'bugPlush', coins: 30 });
  if (br.done) out.push({ id: 'breach2', from: 'breach', items: [['starfruitSeed', 1]], deco: 'mechStatue', coins: 100 });
  const ks = p.keepSolo?.summary || {};
  if (ks.act1) out.push({ id: 'ks1', from: 'keepsolo', deco: 'pillowFort', coins: 40 }); // Pillow Keep Solo: Big Teddy (Act 1) asleep
  if (ks.final) out.push({ id: 'ks2', from: 'keepsolo', items: [['starfruitSeed', 1]], deco: 'featherTrophy', coins: 120 }); // the Sleepy Sheep (Act 4)
  return out;
}

const itemName = (id) => t(ITEMS[id] ? `isl.i.${id}` : `isl.d.${id}`);

// The fish log: every fish, then the night-only dive finds. A moon marks what only comes out at night.
const LOG_IDS = [...FISH_IDS, ...NIGHT_FINDS];
const nightOnly = (id) => !!SEA[id]?.night || (!!FISH[id] && FISH[id].hours[0] >= 18 && FISH[id].hours[1] <= 6);


const _sv = new THREE.Vector3();
const _bean = new THREE.Vector3();
const BERRIES = SPREAD.find((p) => p.id === 'berries');
/** Screen pixels of a world point (the same math as UI.place). */
function screenAt(pos, cam) {
  _sv.copy(pos).project(cam);
  return { x: ((_sv.x + 1) / 2) * window.innerWidth, y: ((1 - _sv.y) / 2) * window.innerHeight };
}

export class SoloIslandScene extends BaseScene {
  // hold to toggle ("Help me play", input.js): decorating's "hold [A]: next thing" (a tap turns): a double tap holds
  get tapHoldButtons() { return this.mode === 'deco' ? ['a'] : null; }
  // a puzzle lock's held buttons (Rock Patrol's push)
  get holdButtons() { return this.mode === 'puzzle' ? this.puzzles?.holds || null : null; }

  /** The island draws with the graphics looks that are on (core/gfx.js, gfxlook.js); a puzzle lock over it (puzzles.js). */
  render(renderer) {
    if (this.look) this.look.render(renderer);
    else renderer.render(this.scene, this.camera);
    this.puzzles?.render(renderer);
  }

  constructor(game, { fromGame = null } = {}) {
    super(game);
    this.toasts = new ToastQueue(game.ui); // one or two pop-ups at a time, paused under panels
    this.key = null;
    this.ownMenu = true; // main.js: out walking, Esc and Start open our own menu, not the game's pause
    setPadLayout('island'); // (main.js keeps it from padLayout every frame)
    // Tab opens the bag here: keep the browser from moving the focus
    this.onTabKey = (e) => { if (e.code === 'Tab') e.preventDefault(); };
    window.addEventListener('keydown', this.onTabKey);
    this.camera.fov = 45;
    this.camera.far = 320;
    this.camera.updateProjectionMatrix();
    this.save = loadIsland(game.roster);
    const S = this.save;
    if (!S.intro && S.born === undefined) S.born = dayIndex(); // (a new island: its first days are quieter: calendar.js newcomer)
    this.asks = new Asks(this); // what villagers ask: one ask each at a time, crops that grow now (asks.js)
    this.asks.fixOld(); // (an old save's open request with a crop that cannot grow now gets its stand-in)
    this.lock = new EventLock(this); // a coming event saved for later (lock.js): first, so today's calendar knows what plays late
    this.lock.prepare(now());

    // night-aware materials: windows, lamps, the lighthouse beam, arcade screens
    const gm = toon(0xffffff).gradientMap;
    this.M = {
      win: new THREE.MeshToonMaterial({ color: 0x9fdcff, gradientMap: gm }),
      lamp: new THREE.MeshBasicMaterial({ color: 0xf3ead2 }),
      beam: new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0, depthWrite: false }),
      screen: new THREE.MeshBasicMaterial({ color: 0x5ad6ff }),
      home: makeHomeMats(), // each villager's own windows (dark while they sleep, homes.js)
    };
    this.scene.background = new THREE.Color(0xbfeeff);
    this.scene.fog = new THREE.Fog(0xbfeeff, 60, 150);
    this.lights = addLights(this.scene, { size: 30 });
    this.lamps = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xffc070, 0, 11, 1.4);
      this.scene.add(l);
      this.lamps.push(l);
    }

    this.map = new IslandMap(this.scene, this.M);
    this.farm = new Farm(this.scene, S);
    this.life = new Life(this, this.map);
    this.hud = new IslandHud(game);
    setPictures((id) => this.picture(id));
    this.fishing = new Fishing(this);
    this.cafe = new Cafe(this);

    this.mode = 'walk';
    this.dlg = null;
    this.modeEl = null;
    this.profilePicker = null;
    this.helpEl = null;
    this.launching = false;
    this.secT = 0;
    this.saveT = 0;
    this.dirty = false;
    this.swing = 0;
    this.camPos = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();

    this.buildDynamic();
    this.ferry = new Ferry(this); // the Party Pier: the ferry to play together, and the badge board
    this.school = new School(this); // the school house: the learning games, saved per profile
    this.ranch = new Ranch(this);
    this.builder = new Builder(this);
    this.shelf = new TrophyShelf(this); // game trophies on a shelf in the cottage, with a close-up view (shelf.js)
    this.greenhouse = new Greenhouse(this);
    this.museum = new Museum(this);
    this.isle2 = new Isle2(this);
    this.photo = new Photo(this);
    this.smalltalk = new SmallTalk(this); // your part in the conversations (smalltalk.js)
    this.post = new Post(this); // letters between the children on this device (post.js)
    this.tour = new Tournament(this);
    this.homes = new Homes(this); // everyone's front door (milestone C)
    this.friends = new FriendsBook(this); // hearts, birthdays and favorite gifts (milestone C)
    this.journal = new Journal(this); // Friends, Tasks, Calendar, Fish log, Museum and Passport in one book with tabs
    this.coach = new Coach(this, { fromGame }); // Coach Bo in the Game Hall and the genre passport (core/passport.js)
    this.passport = new PassportBook(this); // the journal's Passport tab
    this.crabs = new CrabCare(this); // crab friends: help crabs, Crab Cove, a crab who follows you (crabs.js)
    this.zipzap = new ZipZap(this); // Pip's Zip-Zap: rocks, grass and trees to zap, the beam, the scan, upgrades
    this.hops = new Hops(this); // jumping: stepping stones, hidden areas with chests, hop trails and races
    this.arcade = new HallArcade(this); // the Game Hall's classic games: the high-score board, Coach's lines (arcade.js)
    this.puzzles = new Puzzles(this); // puzzle locks on chests and three puzzle doors, about one a week (puzzles.js)
    this.bagUi = new BagUi(this); // the bag panel (bag rows + hotbar) and the cottage chest
    this.farm.objModel = (id) => this.builder.model(id); // sprinklers and scarecrows on the field
    this.seasons = new Seasons(this);
    this.spawnNpcs();
    this.surprise = new Surprises(this); // daily surprises: meteor shower, merchant, balloon visitor, bottle map
    this.village = new Village(this); // the villagers' own lives: conversations, reactions, dramas, projects (village.js)
    this.events = new IslandEvents(this); // rare weather events and the seasonal mystery (events.js)
    this.robot = new Robot(this); // Bolt, Pip's chore robot after the greenhouse (robot.js)
    this.odd = new Odd(this); // the odd-adventure round: behaviour modes, the magic ball and what comes slowly after (odd.js)
    this.sites = this.odd.add(new Sites(this)); // the guest games' own places (sites.js)
    this.worlds = this.odd.add(new OtherWorlds(this)); // what you did in the guest games shows on the island (worlds.js)
    this.todayBoard = new TodayBoard(this); // the Today board and the tomorrow hooks (today.js)
    this.games = new IslandGames(this); // skipping stones, kites, hide-and-seek, snowballs, leaf piles
    this.festGame = new FestGame(this); // the festivals' catching games
    this.play = new Play(this); // villagers play: tag, waves, sunset and stars together, little tasks
    // emotes: [EMOTE] (Y / G) opens a wheel over the bean; villagers, animals and crab friends nearby react
    this.emotes = new Emotes(this, { onEmote: (p, kind) => this.reactToEmote(kind) });
    this.story = new Story(this); // milestone B4: the lighthouse story and the lighthouse top
    this.lightTop = new LightTop(this);
    this.atlas = new IslandAtlas(this); // the map (the journal's first tab, M / View) and the arrow that shows the way
    this.mapKey = true; // main.js: M opens the map here instead of switching the sound (the menu has Sound)
    this.checkRewards();

    // the player
    this.player = null;
    const place = this.map.places.find((p) => p.key === fromGame) || (S.last.place && !since(S.last.at, 6 * HOUR) && this.map.places.find((p) => p.id === S.last.place));
    this.spawnAt = place ? (place.face ? { x: place.door.x + place.face.x * 0.7, z: place.door.z + place.face.z * 0.7 } : { x: place.door.x, z: place.door.z + 1.2 }) : { x: HOME.x + 0.8, z: HOME.z + 4.2 };
    if (fromGame === 'dive') this.spawnAt = { x: DIVE_BOAT.x - 1.0, z: DIVE_BOAT.z + 1.0 };
    if (fromGame === 'ferry') this.spawnAt = { x: FERRY.jetty.x0 + 1.2, z: FERRY.jetty.z }; // home from playing together
    if (this.players.length) this.spawn(this.players[0]);
    S.last.place = null;
    this.photo.check();
    this.applyUnlocks(true);
    this.applySky(true);
    this.secondTick();
    this.snapCamera();

    if (fromGame === 'dive' && S.sea.haul) {
      const h = S.sea.haul;
      const n = h.items.reduce((a, [, k]) => a + k, 0);
      this.later(0.8, () => this.game.ui.toast(t('isl.t.got', { item: `${n} × ${t('dive.title')}` }), 1800));
      S.sea.haul = null;
    }
    if (fromGame === 'cave') this.caveCrystal();
    if (!S.intro) this.later(0.9, () => this.startIntro());
    else if (S.mail.length) this.later(1.2, () => this.mailToast());
    this.updateSound(0, true); // calm island music and ambience (soundscape.js)
    this.look = new IslandLook(this); // the graphics looks that are on (core/gfx.js): glow, wind, softer light, miniature
  }

  // ---------- building ----------

  buildDynamic() {
    const S = this.save;
    // decorations
    this.decoViews = new Map();
    if (S.deco.flag) this.placeDeco('flag', false); // other decorations are yard pieces (build.js), trophies stand on the shelf (shelf.js)
    // branches (wood)
    this.branches = BRANCHES.map(([x, z], i) => {
      const g = makeBranch();
      g.rotation.y = i * 1.7;
      this.put(g, x, z);
      return { i, x, z, g };
    });
    // quest finds
    this.finds = {};
    for (const [id, p] of Object.entries(FINDS)) {
      const g = new THREE.Group();
      if (id === 'feather') { const f = mesh(sph(0.2, 8, 6), 0xff9fd0, 0, 0.3, 0); f.scale.set(0.5, 0.3, 1.6); g.add(f); }
      else if (id === 'starmap') { g.add(mesh(box(0.7, 0.04, 0.5), 0x2e3b6b, 0, 0.1, 0), mesh(sph(0.05, 6, 4), 0xffe14a, 0.1, 0.14, 0.05), mesh(sph(0.05, 6, 4), 0xffe14a, -0.15, 0.14, -0.1)); }
      else g.add(mesh(sph(0.25, 12, 8), toon(0xbff6ff, { emissive: 0x2a5560 }), 0, 0.25, 0));
      const glint = mesh(box(0.08, 0.5, 0.08), basic(0xffffff), 0, 0.9, 0, false);
      g.add(glint);
      g.userData.glint = glint;
      this.put(g, p.x, p.z);
      this.finds[id] = { ...p, g };
    }
    // place labels (game names on their signs)
    this.placeTags = this.map.places.map((pl) => {
      const el = this.game.ui.label('label isl-tag');
      if (pl.site) return { pl, el, pos: new THREE.Vector3(pl.door.x, heightAt(pl.door.x, pl.door.z), pl.door.z + 2.1) }; // (on the ground before it: the place itself stays in view)
      return { pl, el, pos: new THREE.Vector3(pl.door.x, heightAt(pl.door.x, pl.door.z) + (pl.cabinet !== undefined ? 3.8 : 2.6), pl.door.z) };
    });
    this.markEl = this.game.ui.label('label isl-mark');
    this.roomTags = ROOMS.filter((R) => R.tag).map((R) => ({ R, el: this.game.ui.label('label isl-tag'), pos: new THREE.Vector3(R.x, heightAt(R.x, R.z) + R.tag[0], R.z + R.tag[1]) }));
  }

  /** Picture of a sea thing or dish (rendered once). */
  picture(id) {
    if (!hasSeaModel(id)) return this.builder ? thumb(this.game.renderer, `craft:${id}`, () => this.builder.model(id), { rx: 0.35, ry: -0.6 }) : '';
    return thumb(this.game.renderer, id, () => seaModel(id), FISH[id] ? { ry: -0.35 } : RECIPES[id] ? { rx: 0.85 } : { rx: 0.45 });
  }

  dishModel(id) {
    const m = makeDish(id);
    m.scale.setScalar(0.7);
    return m;
  }

  put(obj, x, z, y = null) {
    obj.position.set(x, y ?? heightAt(x, z), z);
    this.scene.add(obj);
    return obj;
  }

  /** The pirate flag on the front corner of the house (the one decoration with a spot of its own). */
  placeDeco(id, celebrate) {
    if (this.decoViews.has(id) || id !== 'flag') return;
    const g = makeDeco('flag', this.M);
    this.put(g, HOME.x - 2.35, HOME.z + 2.15, 2.6);
    this.decoViews.set(id, g);
    if (celebrate) this.confetti.burst(g.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0, { colors: PARTY, count: 40, speed: 6, up: 4, life: 1.4, gravity: -6 });
  }

  spawnNpcs() {
    this.npcs = NPC_IDS.map((id) => {
      const model = makeNpcModel(id);
      const at = now();
      const s = scheduleNow(id, at, this.save);
      const n = { id, def: NPCS[id], model, x: s.spot.x, z: s.spot.z, y: 0, route: [], spotName: s.name, sleep: s.sleep, wantIn: s.inside, wantSpot: s.spot, inside: s.inside, moving: false, wanderT: 2, hop: 0 };
      model.group.position.set(n.x, heightAt(n.x, n.z), n.z);
      model.face?.(0, 1);
      this.scene.add(model.group);
      n.tag = this.game.ui.label('label isl-tag');
      n.zzz = this.game.ui.label('label isl-zzz');
      n.zzz.textContent = 'Zzz';
      n.tagPos = new THREE.Vector3();
      return n;
    });
    // Mumble only appears once you know about the meadow... he is always there, just shy.
  }

  npc(id) { return this.npcs.find((n) => n.id === id); }

  // ---------- players ----------

  spawn(p) {
    const ch = new Character(p.color, { hat: p.hat });
    const { x, z } = this.spawnAt;
    ch.group.position.set(x, heightAt(x, z), z);
    this.scene.add(ch.group);
    const hand = new THREE.Group();
    hand.position.set(0.42, 0.42, 0.12);
    ch.pivot.add(hand);
    this.player = { p, ch, x, z, y: heightAt(x, z), jy: 0, vy: 0, fx: 0, fz: 1, hand, toolId: null, toolMesh: null };
    this.groundCheck(this.player, this.walkState);
    ch.face(0, 1);
    this.puffs.burst(new THREE.Vector3(x, 0.6, z), 0xffffff, { count: 14, speed: 4, size: 0.4 });
  }

  handleJoins() {
    const roster = this.game.roster;
    for (const d of this.game.input.joinRequests()) {
      if (roster.has(d.id)) continue;
      if (roster.players.length) {
        roster.players[0].deviceId = d.id; // one player: a new controller takes over
        this.game.ui.toast(t('solo.takeover'));
        continue;
      }
      const p = roster.join(d);
      if (!p) continue;
      this.game.applyProfile(p);
      this.spawn(p);
      this.game.audio.play('join');
    }
    if (this.player && !this.players.includes(this.player.p)) {
      this.scene.remove(this.player.ch.group);
      this.player = null;
    }
    if (!this.player && this.players.length) this.spawn(this.players[0]);
  }

  // ---------- real time ----------

  secondTick() {
    // the season turned while you play: a request whose crop cannot grow now changes (asks.js), and the villager says so
    for (const id of this.asks.seasonCheck()) this.game.ui.toast(t('isl.ask.season', { name: t(`isl.npc.${id}`), list: askList(this.asks.need(id, this.save.quests[id].n)) }), 5000);
    const at = now();
    this.lock.prepare(at); // (first: a locked event played late changes today's calendar)
    // the genre passport: what island life shows (a first harvest, yard pieces, chests found, dishes served...)
    if ((this.ppT = (this.ppT || 0) + 1) % 5 === 0) syncProfile(this.game, { quiet: false });
    fixSlots(this.save); // every stack keeps its own slot (a full bag sends extras to the chest)
    this.farm.tick(at);
    // tutorial: a crop became ripe
    if (this.save.tut === 4 && Object.values(this.save.tiles).some((tl) => stageOf(tl) === 3)) this.setTut(5);
    // tutorial: the seeds got wet another way (rain, snow, a sprinkler): the watering step is done
    if (this.save.tut === 3 && Object.values(this.save.tiles).some((tl) => tl.crop && tl.wetUntil > at)) this.setTut(4);
    for (const n of this.npcs) this.scheduleNpc(n, at);
    for (const b of this.branches) b.g.visible = since(this.save.branches[b.i], BRANCH_RESPAWN, at);
    for (const [id, f] of Object.entries(this.finds)) f.g.visible = this.findActive(id);
    this.ranch.tick(at);
    this.zipzap.tick(at);
    this.seasons.tick(at);
    this.isle2.tick(at);
    this.crabs.tick(at);
    this.hops.tick(at);
    this.surprise.tick(at);
    this.games.tick(at);
    this.arcade?.tick();
    this.puzzles?.tick();
    this.play.tick(at);
    this.photo.check();
    this.story.tick(at);
    this.village.tick(at);
    this.events.tick(at);
    this.robot.tick(at);
    this.odd.tick(at);
    if (this.player?.on?.secret === 'roof') this.village.note('roof'); // up on the game hall roof: someone saw you
    this.todayBoard.tick(at); // (after the others: it tells what they did on a new day)
    const ind = this.indoors;
    if (ind && !this.wasIndoors) this.todayBoard.onEnterHome(); // the evening: what tomorrow brings
    this.wasIndoors = ind;
    this.applySky(false);
    this.chooseLamps();
  }

  applySky() {
    const h = this.forceHour ?? hourOf(); // the Lamp Festival happens at night, whatever the clock says
    this.hour = h;
    const s = this.seasons ? this.seasons.weatherSky(skyAt(h)) : skyAt(h);
    this.night = s.night;
    const L = this.lights;
    L.hemi.color.setHex(s.hemi);
    L.hemi.groundColor.setHex(s.ground);
    L.hemi.intensity = s.hi;
    L.sun.color.setHex(s.sun);
    L.sun.intensity = s.si;
    this.scene.fog.color.setHex(s.fog);
    this.scene.background.setHex(s.fog);
    this.map.water.material.color.setHex(s.water);
    // the sun travels east to west during the day; the moon hangs high in the south-west at night
    const dayK = THREE.MathUtils.clamp((h - 6) / 13, 0, 1);
    this.sunDir = s.night > 0.6 ? new THREE.Vector3(-0.4, 1, 0.5) : new THREE.Vector3(0.9 - dayK * 1.8, 1, 0.55);
    const lit = s.night > 0.3;
    this.M.win.color.setHex(lit ? 0xffd27a : 0x9fdcff);
    this.M.win.emissive.setHex(lit ? 0x9a6a10 : 0x000000);
    this.M.lamp.color.setHex(lit ? 0xffe08a : 0xf3ead2);
    this.M.beam.opacity = lit ? 0.22 : 0;
    this.M.screen.color.setHex(lit ? 0x8ff0ff : 0x5ad6ff);
    // off by day, not just dark: a light at 0 still costs every pixel of every lit material (about a quarter of a frame
    // in simple graphics, tests/underwater/LOG.md); switching them on recompiles the materials once, at dusk
    for (const l of this.lamps) { l.intensity = lit ? 14 * Math.min(1, (s.night - 0.3) * 2 + 0.3) : 0; l.visible = lit; }
    this.greenhouse?.lights(lit);
    this.story?.applyLamp(lit); // dark while the story is on, a long beam after the festival
    this.lightTop?.afterSky();
  }

  /** Put the few real point lights on the lamps closest to the player. */
  chooseLamps() {
    const p = this.player || { x: HOME.x, z: HOME.z };
    const spots = [...this.map.lampSpots].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    this.lamps.forEach((l, i) => { const s = spots[i]; if (s) l.position.set(s.x, s.y - 0.4, s.z); });
  }

  phaseName(h) {
    return t(h < 5 || h >= 21 ? 'isl.night' : h < 11 ? 'isl.morning' : h < 17 ? 'isl.day' : 'isl.evening');
  }

  // ---------- NPC life ----------

  scheduleNpc(n, at) {
    if (n.talking || n.intro || n.busy || n.doorAnim) return;
    const s = this.village?.schedule(n.id, at) || scheduleNow(n.id, at, this.save); // (a drama's big moment, a building site)
    n.sleep = s.sleep;
    n.wantIn = s.inside; // at home (homes.js): updateNpcs walks them in through the door
    n.wantSpot = s.spot;
    let tx = s.spot.x, tz = s.spot.z;
    // between the islands (Shelby's weekend visits): hop over instead of walking on the sea
    if (Math.hypot(tx - n.x, tz - n.z) > 60) {
      n.x = tx; n.z = tz; n.route = []; n.wanderAt = null; n.spotName = s.name;
      if (s.inside) this.homes.putInside(n);
      else this.puffs.burst(new THREE.Vector3(n.x, 0.8, n.z), 0xffffff, { count: 10, speed: 3, size: 0.35 });
      return;
    }
    if (n.inside) return; // they come out in updateNpcs when their day starts
    // at bedtime: straight to the doorstep (also after a scene or a test moved them)
    if (s.inside && (s.name !== n.spotName || (!n.route.length && Math.hypot(tx - n.x, tz - n.z) > 0.35))) {
      n.spotName = s.name;
      n.route = n.def.wander || n.def.isle ? [{ x: tx, z: tz }] : this.map.route(n.x, n.z, tx, tz);
      return;
    }
    if (n.def.wander && !s.inside) {
      n.wanderT -= 1;
      if (n.wanderT <= 0 || !n.wanderAt) {
        n.wanderT = 3 + Math.random() * 4;
        const a = Math.random() * Math.PI * 2;
        n.wanderAt = { x: tx + Math.cos(a) * n.def.wander, z: tz + Math.sin(a) * n.def.wander * 0.7 };
        if (!n.route.length) n.route = [n.wanderAt];
      }
      return;
    }
    if (s.name !== n.spotName) {
      n.spotName = s.name;
      n.route = this.map.route(n.x, n.z, tx, tz);
    }
  }

  updateNpcs(dt) {
    for (const n of this.npcs) {
      let moving = false;
      const free = !n.busy && !n.talking && !n.intro && !n.away;
      // homes: walk in at bedtime, come out when the day starts (homes.js)
      if (n.doorAnim) moving = this.homes.animate(n, dt) && n.doorAnim?.t > 0.35;
      else if (n.inside) { if (!n.wantIn && free) this.homes.comeOut(n); }
      else if (n.wantIn && free && !n.route.length) {
        const sp = n.wantSpot;
        if (sp && Math.hypot(sp.x - n.x, sp.z - n.z) < 0.4) this.homes.goIn(n);
      }
      if (n.doorAnim || n.inside) {
        // (positioned by the door animation, or out of sight indoors)
      } else if (n.route.length && !n.talking) {
        const w = n.route[0];
        const dx = w.x - n.x, dz = w.z - n.z, d = Math.hypot(dx, dz);
        if (d < 0.15) n.route.shift();
        else {
          const sp = Math.min(d, NPC_SPEED * dt);
          n.x += (dx / d) * sp;
          n.z += (dz / d) * sp;
          n.model.face(dx, dz);
          moving = true;
        }
      } else if (!n.talking && !moving) {
        // idle: face the player when close, else look toward the camera
        const P = this.player;
        if (P && Math.hypot(P.x - n.x, P.z - n.z) < 5) n.model.face(P.x - n.x, P.z - n.z);
      }
      if (n.playMove) moving = true; // running in a game (tag: play.js)
      n.moving = moving;
      n.hop = Math.max(0, n.hop - dt * 2.5);
      n.y = (n.doorAnim?.y ?? n.yOverride ?? this.map.floorAt(n.x, n.z, this.save.unlocks.bridge)) + Math.sin(n.hop * Math.PI) * 0.8;
      n.model.group.position.set(n.x, n.y, n.z);
      n.model.group.visible = !n.away && !this.homes.hidden(n);
      n.model.update(dt, { moving: moving ? 0.5 : 0, grounded: true, vy: 0 });
      if (n.sleep && !moving) {
        if (n.model.eyes) n.model.eyes.scale.y = 0.12;
        n.model.pivot.scale.y *= 0.94;
      }
    }
  }

  // ---------- dialog ----------

  /** Show lines one by one: [{ who, key, vars, text, choices, onChoice(i), fx() }]. done() at the end. */
  say(lines, done) {
    this.dlg = { lines, i: 0, t: 0, done, choice: 0 };
    this.mode = 'dialog';
    this.showLine();
  }

  lineVoice(L) {
    if (L.who && NPCS[L.who]) return NPCS[L.who].voice;
    if (L.css) return { css: L.css }; // a guest (the merchant, the balloon visitor: surprise.js)
    return { css: '#8a5a32' };
  }

  showLine() {
    const d = this.dlg;
    const L = d.lines[d.i];
    const v = this.lineVoice(L);
    const text = L.text ?? t(L.key, { name: this.playerName, ...L.vars });
    d.t = 0;
    d.choice = 0;
    const st = L.who && NPCS[L.who] ? npcState(this.save, L.who) : null;
    this.renderLine(L, text, v, st);
    // villagers in their voice type (src/core/voices.js 'isl.<id>'), half asleep at the door; other lines: the narrator
    speak(text, L.speaker || (L.who && NPCS[L.who] && L.key !== 'isl.sleep' ? { speaker: `isl.${L.who}`, mood: L.key?.startsWith('isl.knock.') ? 'sleepy' : undefined } : 'narrator'));
    this.game.audio.play('select');
    L.fx?.();
  }

  renderLine(L, text, v, st) {
    this.hud.setDialog({ who: L.name ?? (L.who ? t(`isl.npc.${L.who}`) : ''), text, css: v.css, hearts: st && L.who !== 'mumble' ? heartsOf(st) : undefined, choices: L.choices?.map((k) => cap(k.text ?? t(k))), index: this.dlg.choice });
  }

  updateDialog(inp, dt) {
    const d = this.dlg;
    const L = d.lines[d.i];
    d.t += dt;
    if (L.choices) {
      const step = inp.stepX || -inp.stepY;
      if (step) {
        d.choice = (d.choice + step + L.choices.length) % L.choices.length;
        this.game.audio.play('select');
        this.renderLine(L, L.text ?? t(L.key, { name: this.playerName, ...L.vars }), this.lineVoice(L), L.who && NPCS[L.who] ? npcState(this.save, L.who) : null);
      }
    }
    // [C] on a question picks the last answer ("no") on a keyboard (Q). A gamepad's B never picks an
    // answer: on a question it does nothing, on a plain line it goes on like A and X.
    const pad = this.onPad;
    const back = !!L.choices && inp.cPressed && !pad;
    const next = inp.aPressed || inp.bPressed || back || (pad && !L.choices && inp.cPressed);
    if (d.t < 0.25 || !next) return;
    d.i++;
    if (L.choices) {
      const pick = back && !inp.aPressed && !inp.bPressed ? L.choices.length - 1 : d.choice;
      this.hud.setDialog(null);
      this.mode = 'walk';
      this.dlg = null;
      L.onChoice?.(pick);
      if (!this.dlg) d.done?.();
      return;
    }
    if (d.i < d.lines.length) { this.showLine(); return; }
    this.hud.setDialog(null);
    this.mode = 'walk';
    this.dlg = null;
    d.done?.();
  }

  get playerName() {
    return this.game.solo?.profile?.name || this.player?.p.name || '';
  }

  // ---------- intro and tutorial ----------

  startIntro() {
    const hz = this.npc('hazel'), pip = this.npc('pip');
    const P = this.player;
    if (!P) { this.later(0.5, () => this.startIntro()); return; }
    // Aunt Hazel and Pip pop in to say hello (a new friend at night: they pop out to say hello)
    const pop = (n, dx, dz) => {
      n.intro = true;
      n.route = [];
      n.inside = false;
      n.doorAnim = null;
      n.x = P.x + dx;
      n.z = P.z + dz;
      n.sleep = false;
      this.puffs.burst(new THREE.Vector3(n.x, 0.6, n.z), 0xffffff, { count: 10, speed: 3, size: 0.35 });
      n.model.face(P.x - n.x, P.z - n.z);
    };
    pop(hz, 1.6, 1.2);
    pop(pip, -1.6, 1.2);
    P.ch.face(0, 1);
    const H = (k, fx) => ({ who: 'hazel', key: `isl.hazel.${k}`, fx });
    const Pp = (k, fx) => ({ who: 'pip', key: `zz.pip.${k}`, fx });
    // Pip built the Zip-Zap from rocket parts; Aunt Hazel gives seeds and teaches farming with it
    // the farming steps are a tutorial (core/tutorial.js): Hazel asks whether to show them, unless this profile
    // turned tutorials off ("Help me play"); "I know how to play" skips them (nothing they give is held back)
    const ask = wantsTutorial(this.game, [P.p], 'island');
    let skipSteps = !ask;
    const lines = [H('intro1'), Pp('intro', () => { pip.hop = 1; this.giveItems([['zipzap', 1]], true); this.selectItem('zipzap'); }),
      H('intro3', () => this.giveItems([['radishSeed', 6], ['carrotSeed', 3]], true)), { ...H('intro4'), vars: { bagHow: this.bagKey(true) } },
      // (her radish job and the question are one line, so the welcome is as long as before)
      ask ? { ...H('q1.askTut'), choices: ['isl.tut.yes', 'isl.tut.no'], onChoice: (i) => { skipSteps = i === 1; } } : H('q1.ask')];
    this.say(lines, () => {
      const S = this.save;
      S.intro = true;
      npcState(S, 'hazel').met = true;
      npcState(S, 'pip').met = true;
      this.asks.give('hazel', 0); // (her radish job: the new island's first request of the day, asks.js)
      this.selectItem('zipzap');
      if (skipSteps) this.skipFarmSteps(ask);
      else this.setTut(1);
      for (const n of [hz, pip]) { n.intro = false; n.spotName = null; }
      this.markDirty();
      this.game.ui.toast(t('isl.t.quest'));
    });
  }

  /** Hold this item: select its hotbar slot (from the bag rows it first moves down to the hotbar). */
  selectItem(id) {
    const S = this.save;
    fixSlots(S); // (a stack someone just pushed may not have its slot yet)
    const it = S.inv.find((x) => x.id === id && x.slot < HOTBAR) || S.inv.find((x) => x.id === id);
    if (!it) return false;
    if (it.slot >= HOTBAR) {
      const free = freeSlot(S.inv, HOTBAR);
      const to = free >= 0 ? free : S.sel;
      const other = S.inv.find((x) => x.slot === to);
      if (other) other.slot = it.slot;
      it.slot = to;
    }
    S.sel = it.slot;
    return true;
  }

  /** The stack in your hand (the selected hotbar slot), or null. */
  get held() { return heldOf(this.save); }

  /** A per-player text (its [B] names only this player's button). */
  nm(k, v) { return tFor(this.player?.p, k, v); }

  /**
   * Skip the farming tutorial (Hazel's question, the menu, or tutorials off): straight to step 8, which is what
   * the steps lead to (the story, Pip's camera and the decorating task wait for it). Hazel's radish job stays.
   */
  skipFarmSteps(said = true) {
    const S = this.save;
    if (S.tut >= 8) return;
    S.tut = 8;
    markTutorial(this.game, [this.player?.p], 'island', true);
    this.markDirty();
    if (said) this.say([{ who: 'hazel', key: 'isl.hazel.tutSkip' }]);
  }

  /** The menu's "Skip the farming steps" shows while they run. */
  get farmStepsOn() { return !!this.save.intro && this.save.tut >= 1 && this.save.tut <= 7; }

  setTut(n) {
    if (this.save.tut >= n && n !== 0) return;
    this.save.tut = n;
    if (n === 8) markTutorial(this.game, [this.player?.p], 'island'); // done: not asked again on this profile
    if (n === 2) this.selectItem('radishSeed');
    if (n === 3) this.selectItem('zipzap');
    if (n >= 1 && n <= 7) this.readTut(n, 0);
    this.markDirty();
  }

  /** Read a tutorial step aloud (help) once you are walking again, so it does not cut off a villager. */
  readTut(n, tries) {
    this.later(0.8, () => {
      if (this.save.tut !== n) return;
      if (this.mode !== 'walk' && tries < 20) { this.readTut(n, tries + 1); return; }
      if (this.mode === 'walk') speak(tFor(this.player?.p, `isl.tut.${n}`), 'narrator');
    });
  }

  /** The first tasks, for the list on screen (the journal's Tasks tab shows them all). */
  tasks() {
    return this.allTasks().slice(0, 5);
  }

  allTasks() {
    const S = this.save;
    const out = [];
    if (S.intro && S.tut >= 1 && S.tut <= 7) out.push(t(`isl.tut.${S.tut}`));
    if (S.mail.length) out.push(t('isl.task.mail'));
    const dare = this.post?.task(); if (dare) out.push(dare); // a challenge from another child
    // a villager's request shows while it is their one ask (asks.js: a story or farming step for them comes first)
    for (const [id, q] of Object.entries(S.quests)) if (this.asks.shown(id) === 'request') out.push(id === 'hazel' && NPCS.hazel.quests[q.n]?.reward?.unlock === 'greenhouse' ? t('gh.task.quest', { text: this.questText(id, q.n) }) : this.questText(id, q.n));
    if (S.intro) { const gh = greenhouseTask(S); if (gh) out.push(gh); } // what it takes to fix the greenhouse (greenhouse.js)
    if (S.intro && S.tut >= 8) { const dt = this.builder.task(); if (dt) out.push(dt); } // things to place: how to decorate (build.js)
    out.push(...this.crabs.tasks());
    if (S.intro && !S.unlocks.bridge && S.tut >= 5) out.push(t('isl.task.bridge', { n: S.unlocks.bridgeWood, m: BRIDGE_WOOD }));
    if (S.unlocks.rockBuster && !S.unlocks.mine) out.push(t('isl.task.mine'));
    if (S.sea.quest === 1) out.push(t('isl.task.fish', { n: Math.min(3, S.sea.caught - (S.sea.questBase || 0)) }));
    if (S.sea.suit && !S.sea.dives) out.push(t('isl.task.dive'));
    if (S.sea.suit && S.sea.dives && !S.cafe.repaired) out.push(t('isl.task.cafe', { w: Math.min(10, count(S, 'wood')) }));
    if (S.cafe.repaired && !S.cafe.cooked) out.push(t('isl.task.cook'));
    if (S.cafe.repaired && S.cafe.cooked && !S.cafe.nights) out.push(t('isl.task.serve'));
    if (S.unlocks.barn && S.ranch.animals.length && S.ranch.trough <= 0) out.push(t('isl.task.hay'));
    if ((S.quests.hazel?.n === 2) && this.asks.shown('hazel') === 'request' && !count(S, 'stone')) out.push(t('isl.task.bench'));
    out.unshift(...this.seasons.tasks());
    out.unshift(...this.surprise.tasks(), ...this.play.tasks()); // (today's surprise and little task)
    out.push(...this.games.tasks()); // (leaf piles in autumn, last)
    out.push(...this.village.tasks()); // a social happening's clues or things to bring (social.js)
    out.push(...this.odd.tasks()); // the odd-adventure round (odd.js)
    out.unshift(...this.tour.tasks());
    out.unshift(...this.story.tasks());
    out.unshift(...this.events.tasks()); // the seasonal mystery's next step
    if (this.isle2.here()) out.unshift(t('isl.task.isle'));
    if (count(S, 'seaChart') && !S.isle2.chart) out.unshift(t('isl.task.chart'));
    // while the farming steps run, the step comes first (a new child follows the top line)
    if (S.intro && S.tut >= 1 && S.tut <= 7) { const k = out.indexOf(t(`isl.tut.${S.tut}`)); if (k > 0) out.unshift(...out.splice(k, 1)); }
    return out;
  }

  questText(id, n) {
    const q = NPCS[id].quests[n];
    // the name inside a sentence: Norwegian titles are small there ("Gi tante Hassel 1 gulrot"; play-test)
    const kIn = `isl.npcIn.${id}`, name = t(kIn) !== kIn ? t(kIn) : t(`isl.npc.${id}`);
    if (q.find) return `${t('isl.q.find', { item: t(`isl.i.${q.find}`), name })} ${t('isl.q.where', { where: t(`isl.where.${q.find}`) })}`;
    const need = this.asks.need(id, n); // (as given: a crop that could not grow then has its stand-in)
    const list = needList(this.save, need, t);
    // ready to hand in, but they are at home for the night: say when they come out
    const away = this.questReady(id, n) ? this.homes.awayNote(id, now()) : '';
    // a crop that does not grow this season (and no greenhouse yet): say when it does, so the task is no dead end
    const S = this.save;
    const late = S.unlocks.greenhouse ? [] : need.filter(([it, k]) => CROPS[it] && count(S, it) < k && !inSeason(it, this.seasons.season));
    const when = late.map(([it]) => t('isl.q.season', { item: itemName(it), list: CROPS[it].seasons.map((sn) => t(`isl.seasonIn.${sn}`)).join(t('isl.or')) })).join(' ');
    return t('isl.q.bring', { name, list }) + (away ? ` ${away}` : '') + (when ? ` ${when}` : '');
  }

  findActive(id) {
    const S = this.save;
    if (S.found[id] || owns(S, id)) return false;
    return Object.entries(S.quests).some(([npc, q]) => NPCS[npc].quests[q.n]?.find === id);
  }

  // ---------- inventory and rewards ----------

  giveItems(list, quiet = false) {
    for (const [id, n] of list) {
      give(this.save, id, n);
      if (!quiet) this.gotToast(n > 1 ? `${n} ${itemName(id)}` : itemName(id));
    }
    this.game.audio.play('star');
    this.markDirty();
  }

  /** Hand out a reward: { items, coins, deco, unlock }. */
  grant(r) {
    if (!r) return;
    if (r.items) this.giveItems(r.items);
    if (r.coins) { this.save.coins += r.coins; this.game.audio.play('coin'); this.coinToast(r.coins); }
    if (r.deco) this.addDeco(r.deco);
    if (r.unlock) this.unlock(r.unlock);
    this.markDirty();
  }

  // ---------- toasts that merge (see toasts.js) ----------

  /** "You got: a, b, c" (several gifts at once become one toast). */
  gotToast(item, ms = 1800) {
    this.game.ui.toast('', ms, { group: 'got', add: item, fmt: (v) => t('isl.t.got', { item: v.join(', ') }) });
  }

  /** "+n coins" (coins that arrive together are added up). */
  coinToast(n) {
    this.game.ui.toast('', 1600, { group: 'coins', add: n, fmt: (v) => t('isl.t.coins', { n: v.reduce((a, b) => a + b, 0) }) });
  }

  /** "A letter in the mailbox" / "3 letters in the mailbox". */
  mailToast() {
    const n = this.save.mail.length;
    if (!n) return;
    this.game.ui.toast('', 2600, { group: 'mail', add: n, fmt: (v) => (v[v.length - 1] > 1 ? t('isl.t.mailN', { n: v[v.length - 1] }) : t('isl.t.mail')) });
  }

  /** News of the day (festival, rain, birthday) in one toast. */
  dayToast(text) {
    this.game.ui.toast('', 2800, { group: 'day', add: text, fmt: (v) => v.join(' · ') });
  }

  /** True while a full panel (or the bag) covers the screen: the toast queue waits. */
  get panelOpen() {
    return this.hud.panel.style.display !== 'none' || ['bag', 'zzbench', 'shop', 'letter', 'cook', 'log', 'bench', 'cal', 'menu', 'photo', 'album', 'museum', 'sail', 'board', 'tourEnd', 'festival', 'journal', 'crabs', 'map', 'school', 'pier', 'shelf', 'today', 'mystery', 'post'].includes(this.mode) || !!this.helpEl || !!this.story?.fest;
  }

  picture3d(key, make) {
    return thumb(this.game.renderer, key, make, { rx: 0.35, ry: -0.6 });
  }

  addDeco(id) {
    this.save.deco[id] = true;
    if (isTrophy(id)) { this.village?.note('trophy', { item: `@isl.d.${id}` }); this.shelf.add(id); this.game.ui.toast(t('shelf.t.new', { item: t(`isl.d.${id}`) }), 2400); return; } // onto the trophy shelf in the cottage
    if (id === 'flag') this.placeDeco(id, true);
    else this.builder.addDecoration(id, true);
    this.game.ui.toast(t('isl.t.deco', { item: t(`isl.d.${id}`) }), 2200);
  }

  unlock(key) {
    const S = this.save;
    if (S.unlocks[key]) return;
    S.unlocks[key] = true;
    const msg = { rockBuster: 'zz.t.rockBuster', bridge: 'isl.t.bridge', mine: 'isl.t.mine', burrow: 'isl.t.burrow', bigCan: 'isl.t.bigCan', discount: 'isl.t.discount', starfruit: 'isl.t.starfruit', barn: 'isl.t.barn', rosaHelps: 'isl.t.rosaHelps', goldRod: 'isl.t.goldRod', greenhouse: 'isl.t.greenhouse' }[key];
    if (key === 'greenhouse') this.greenhouse.fix();
    if (key === 'bridge') this.hops.addRiverStones();
    if (key === 'barn') { this.ranch.addAnimal('chicken'); this.ranch.addAnimal('chicken'); this.ranch.refresh(); }
    if (msg) this.game.ui.toast(t(msg), 3000); // (toasts are not read aloud: the narrator reads story and help)
    this.game.audio.play('fanfare');
    this.applyUnlocks(false);
    this.markDirty();
  }

  /** Show the world as the unlocks say (bridge fixed, rocks gone, burrow up). */
  applyUnlocks(first) {
    const U = this.save.unlocks;
    const m = this.map;
    m.bridgeBroken.visible = !U.bridge;
    m.bridgeFixed.visible = !!U.bridge;
    m.rockfall.visible = !U.mine;
    m.burrow.visible = !!U.burrow;
    if (!first) {
      const burst = (x, y, z) => this.confetti.burst(new THREE.Vector3(x, y, z), 0, { colors: PARTY, count: 60, speed: 8, up: 5, life: 1.6, gravity: -7 });
      if (U.bridge && !this.shownBridge) burst(BRIDGE.x, 1.5, BRIDGE.z);
      if (U.mine && !this.shownMine) { burst(ROCKFALL.x, 1.5, ROCKFALL.z); this.puffs.burst(new THREE.Vector3(ROCKFALL.x, 1, ROCKFALL.z), 0xbdb8cf, { count: 30, speed: 5, size: 0.8, life: 1.2 }); }
      if (U.burrow && !this.shownBurrow) { const b = m.places.find((p) => p.id === 'burrow'); burst(b.x, 2, b.z); }
    }
    this.shownBridge = U.bridge;
    this.shownMine = U.mine;
    this.shownBurrow = U.burrow;
  }

  /**
   * Start (Esc) pauses the whole game (main.js) during anything that runs on its own: an activity or a mini-game,
   * a puzzle lock, a panel, a hop trail's run. Out walking (no run) both open the island's own menu instead, and
   * close it again. In a panel you opened yourself (the bag, a shop, the journal...) Esc is one step back: it closes
   * the panel, as people expect of Esc; Start still pauses there.
   */
  freezePause() {
    if (this.launching || this.profilePicker || this.camView && this.mode === 'walk') return false;
    if (this.mode === 'menu') return false;
    if (ESC_BACK.has(this.mode) && this.game.input.escPressed) return false;
    if (this.mode === 'walk') return !!(this.hops?.run && !this.hops.run.done);
    return true;
  }

  /** The child whose island this is. */
  get profile() { return this.game.solo?.profile || null; }

  /** True while the player is inside the cottage. */
  get indoors() {
    return !!(this.player && this.builder?.inside(this.player));
  }

  get walkState() {
    const U = this.save.unlocks;
    return { bridge: U.bridge, mine: U.mine, burrow: U.burrow, cafe: this.save.cafe.repaired };
  }

  checkRewards() {
    const S = this.save;
    for (const r of gameRewards(this.game.roster.progress)) {
      if (S.rewards[r.id]) continue;
      S.rewards[r.id] = true;
      S.mail.push(r);
    }
    deliverCoopMail(this.game.roster.progress, S); // gifts for playing together on the shared island (core/coop.js)
    this.post.arrive(); // letters from the other children (core/post.js)
    this.smalltalk.arrive(); // news to tell the villagers
    this.markDirty();
  }

  /** Back from Crystal Caves: once a day, Keeper Bram sends a crystal you found (new kinds first). */
  caveCrystal() {
    const S = this.save, today = dayKey();
    if (!S.museum) S.museum = { got: {}, steps: 0 };
    if (S.museum.caveDay === today) return;
    S.museum.caveDay = today;
    const kinds = ['roseQuartz', 'skyTopaz', 'sunCitrine'];
    const id = kinds.find((k) => !S.museum.got[k] && !owns(S, k) && !S.mail.some((m) => m.items?.[0]?.[0] === k)) || kinds[Math.floor(dayRand(`cave:${today}`) * 3)];
    S.mail.push({ id: 'cave', from: 'cave', items: [[id, 1]] });
    this.markDirty();
  }

  /** Today's things with a place, for the map (atlas.js): the Today board, the villagers' projects, rare events. */
  mapToday() {
    return [...this.todayBoard.mapItems(), ...(this.village?.mapItems?.() || []), ...(this.events?.mapItems?.() || []), ...(this.robot?.mapItems?.() || []), ...(this.odd?.mapItems?.() || [])];
  }

  /** The island's music and ambience switches (per profile; old saves: both on). */
  get soundPrefs() {
    const S = this.save;
    if (!S.sound || typeof S.sound !== 'object') S.sound = { music: true, amb: true };
    return S.sound;
  }

  /** Music for the time of day and season (a soft crossfade), ambience for where you are (a few times a second). */
  updateSound(dt, first = false) {
    if (!first && (this.soundT = (this.soundT || 0) - dt) > 0) return;
    this.soundT = 0.25;
    const pr = this.soundPrefs, P = this.player, h = this.forceHour ?? hourOf();
    const season = this.seasons?.season || 'summer';
    const music = musicFor(h, this.isle2?.here() ? 'summer' : season);
    this.game.audio.playMusic(music, { fade: first ? 0 : 4, level: pr.music ? 1 : 0 });
    const amb = P ? ambienceFor({ x: P.x, z: P.z, y: P.fy, h, season, rainy: !!this.seasons?.rainy, indoors: this.indoors, isle: !!this.isle2?.here() }) : {};
    this.game.audio.setAmbience(amb, { level: pr.amb ? 1 : 0 });
    this.soundState = { music, amb, musicOn: pr.music, ambOn: pr.amb };
  }

  markDirty() { this.dirty = true; }

  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.game.roster.save();
  }

  // ---------- friendship ----------

  addPts(id, n) {
    if (n <= 0) return;
    const st = npcState(this.save, id);
    const before = heartsOf(st);
    st.pts = Math.min(MAX_HEARTS * PTS_PER_HEART, st.pts + n);
    if (heartsOf(st) > before) {
      const npc = this.npc(id);
      this.game.ui.toast(t('isl.t.heart', { name: t(`isl.npc.${id}`) }), 2000);
      this.confetti.burst(new THREE.Vector3(npc.x, 2.2, npc.z), 0, { count: 24, speed: 4, up: 4, colors: [0xff5d73, 0xff9fd0, 0xffffff], life: 1.2, gravity: -5 });
      this.game.audio.play('rescue');
    }
    this.markDirty();
  }

  questReady(id, n) {
    const q = NPCS[id].quests[n];
    if (!q) return false;
    if (q.find) return count(this.save, q.find) > 0;
    return this.asks.need(id, n).every(([it, k]) => count(this.save, it) >= k);
  }

  /** A request's line (isl.<id>.q<n>.ask/wait/done): with a stand-in crop, the line's own "Sw" version naming it. */
  questLine(id, n, part, fx) {
    const k = `isl.${id}.q${n + 1}.${part}`;
    const sw = this.asks.swapped(id, n) || (part === 'ask' && JSON.stringify(this.asks.need(id, n)) !== JSON.stringify(NPCS[id].quests[n]?.need));
    return { who: id, key: sw && t(`${k}Sw`) !== `${k}Sw` ? `${k}Sw` : k, vars: { list: askList(this.asks.need(id, n)) }, fx };
  }

  /** Something new to say: an event, a quest to give or a quest to finish. */
  hasNews(id) {
    const S = this.save;
    const st = npcState(S, id);
    const def = NPCS[id];
    if (!st.met && S.intro) return true;
    if (this.odd?.hasNews(id)) return true; // a lesson or a happening of the odd-adventure round (odd.js)
    if (id === 'coach') return this.coach.hasNews(); // stamps to hand out, trials to cheer for
    if (this.story?.hasNews(id)) return true;
    if (this.play?.hasNews(id)) return true; // today's little task
    if (this.village?.hasNews(id)) return true; // a drama's news (village.js)
    if (this.events?.hasNews(id)) return true; // Hoot's torn page (events.js)
    if (id === 'grumbleton' && S.intro && (!S.sea.rod || (S.sea.quest === 1 && S.sea.caught - (S.sea.questBase || 0) >= 3) || (count(S, 'seaChart') && !S.isle2?.chart) || this.tour?.newsToday(now()))) return true;
    const ev = def.events[st.ev];
    if (ev && heartsOf(st) >= ev.at) return true;
    // the request chain: only while it is their one ask (asks.js: no "!" for one that waits)
    const q = S.quests[id];
    if (q) return this.asks.mine(id, 'request') && this.questReady(id, q.n);
    return this.asks.requestDue(id) && this.asks.mine(id, 'request');
  }

  talkTo(n) {
    const S = this.save;
    const id = n.id, def = n.def, st = npcState(S, id), at = now();
    const P = this.player;
    n.model.face(P.x - n.x, P.z - n.z);
    P.ch.face(n.x - P.x, n.z - P.z);
    if (n.sleep) {
      this.say([{ who: id, key: 'isl.sleep', vars: { name: t(`isl.npc.${id}`) } }]);
      return;
    }
    // today's little task (asking, or the thing you bring back: play.js)
    if (this.play.talk(n)) return;
    n.talking = true;
    // the odd-adventure round first: a lesson (Coach's Sporty mode, Mumble's Sneaky mode), a clue, a rumour (odd.js)
    if (this.odd.talk(n, () => { n.talking = false; this.markDirty(); })) { st.met = true; return; }
    // Coach Bo: while he builds his obstacle course, his first chat of the day asks for wood (village.js)
    if (id === 'coach' && st.met && this.village.talk(n, () => { n.talking = false; this.markDirty(); })) return;
    if (id === 'coach') { this.coach.talk(n); return; } // Coach Bo: stamps, suggestions, trials (coach.js)
    // the lighthouse story first (milestone B4)
    if (this.story.talk(n, () => { n.talking = false; this.markDirty(); })) {
      st.met = true;
      if (canTalkBonus(st, at)) { st.talkAt = at; this.addPts(id, TALK_PTS); }
      return;
    }
    // a drama's news or a project's ask (village.js), once each
    if (st.met && (this.village.talk(n, () => { n.talking = false; this.markDirty(); }) || this.events.talk(n, () => { n.talking = false; this.markDirty(); }))) {
      if (canTalkBonus(st, at)) { st.talkAt = at; this.addPts(id, TALK_PTS); }
      return;
    }
    const L = (k, vars, fx) => ({ who: id, key: `isl.${id}.${k}`, vars, fx });
    const lines = [];
    let after = null;
    const bday = this.seasons.birthdayLine(n);
    const sea = (id === 'grumbleton' ? this.seaTalk(n, L) : null) || this.seasons.festTalk(n);
    if (sea && bday) sea.lines.unshift(bday);
    if (sea) {
      if (!st.met) { st.met = true; sea.lines.unshift(L('meet')); }
      if (canTalkBonus(st, at)) { st.talkAt = at; this.addPts(id, TALK_PTS); }
      // (on festival days too: today's little task at the end)
      if (!sea.lines.some((l) => l.choices)) { const ask = this.play.askLine(n); if (ask) sea.lines.push(ask); }
      const fest = !sea.lines.some((l) => l.choices) && this.festGame.askLine(n); // the festival's game (festgame.js)
      if (fest) sea.lines.push(fest);
      this.say(sea.lines, () => { sea.after?.(); this.markDirty(); this.afterTalk(n); });
      return;
    }
    if (!st.met) { st.met = true; lines.push(L('meet')); }
    if (bday) lines.push(bday);
    const seen = this.village.reactLine(n); // something you did that they saw (once, by one villager)
    if (seen) lines.push(seen);
    else if (st.met && !bday && lines.length === 0) { const heard = this.smalltalk.hear(n); if (heard) lines.push(heard); } // what they heard about you, or remember
    const ev = def.events[st.ev];
    const q = S.quests[id];
    if (ev && heartsOf(st) >= ev.at) {
      const k = st.ev + 1;
      for (let i = 1; i <= ev.lines; i++) lines.push(L(`ev${k}.${i}`, null, i === 1 ? () => { n.hop = 1; } : ev.fx === 'rocket' && i === 3 ? () => this.seasons.launchRocket() : i === ev.lines ? () => this.celebrate(n) : null));
      after = () => { st.ev++; this.grant(ev.reward); };
    } else if (q) {
      if (this.questReady(id, q.n)) {
        lines.push(this.questLine(id, q.n, 'done', () => this.celebrate(n)));
        after = () => this.completeQuest(id, q.n);
      } else lines.push(this.questLine(id, q.n, 'wait'));
    } else if (this.asks.requestDue(id) && this.asks.mine(id, 'request') && lines.length < 2) {
      // the next request: only when it is their one ask, and in a new island's first week one first request a day (asks.js)
      const qn = st.q;
      this.asks.give(id, qn); // (saved now with what grows this season; the line names it)
      lines.push(this.questLine(id, qn, 'ask'));
      after = () => { this.game.ui.toast(t('isl.t.quest')); this.game.audio.play('beep'); };
    } else if (!lines.length) {
      if (id === 'grumbleton' && S.sea.quest === 1) lines.push(L('fishWait', { n: S.sea.caught - (S.sea.questBase || 0) }));
      else lines.push(this.story.waitLine(n) || this.chatLine(n, st));
    }
    // a friendly chat sometimes mentions a favorite gift (it goes into the Friends book)
    // today's little task, or an invitation to play (hide-and-seek with Mumble, tag or snowballs with Pip: play.js)
    if (!after && lines.length <= 1) { const more = this.play.askLine(n) || this.play.offer(n) || this.smalltalk.offer(n); if (more) lines.push(more); }
    if (!after && lines.length <= 1 && !lines[0]?.choices) { const tell = this.friends.tellLine(n); if (tell) lines.push(tell); }
    if (canTalkBonus(st, at)) { st.talkAt = at; this.addPts(id, TALK_PTS); }
    this.say(lines, () => {
      after?.();
      this.markDirty();
      this.afterTalk(n);
    });
  }

  chatLine(n, st) {
    const id = n.id;
    const p = this.game.roster.progress;
    const gk = n.def.game?.(p);
    const L = (k, vars) => ({ who: id, key: `isl.${id}.${k}`, vars });
    n.chatI = (n.chatI || 0) + 1;
    if (gk && n.chatI % 2 === 1) return L(gk, { n: id === 'bram' ? p.lighthouse?.crystals || 0 : p.skyhop || 0 });
    if (id === 'shelby' && n.chatI % 2 === 1) return this.crabs.shelbyLine(); // Shelby looks after Crab Cove
    if (n.chatI % 3 === 2) { const hint = this.hops.hintLine(n); if (hint) return hint; } // a hidden spot you have not found
    const pool = heartsOf(st) >= 2 ? [1, 2, 3, 4, 5] : [1, 2, 3];
    return L(`chat${pool[(n.chatI + st.pts) % pool.length]}`);
  }

  /** After talking: offer the held gift, then (Rosa) open the shop. */
  afterTalk(n) {
    const S = this.save;
    if (this.mode !== 'walk') { n.talking = false; return; } // (a game started from the chat: games.js)
    const held = this.held;
    const st = npcState(S, n.id);
    const shop = () => { n.talking = false; if (n.id === 'rosa') this.openShop(); if (n.id === 'hoot' && !n.sleep) this.museum.open(); };
    if (held && isGift(held.id)) {
      this.say([{ who: n.id, key: 'isl.giftAsk', vars: { name: t(`isl.npc.${n.id}`), item: itemName(held.id) }, choices: ['isl.yes', 'isl.no'], onChoice: (i) => {
        if (i !== 0) { shop(); return; }
        if (!canGift(st, now())) { this.say([{ who: n.id, key: 'isl.giftLater' }], shop); return; }
        take(S, held.id, 1);
        st.giftAt = now();
        const ts = taste(n.id, held.id);
        if (this.friends.learn(n.id, held.id, ts)) this.later(0.6, () => this.game.ui.toast(t('isl.fb.learned', { name: t(`isl.npc.${n.id}`) }), 1800));
        const bd = this.seasons.isBirthday(n.id);
        this.addPts(n.id, GIFT_PTS[ts] * (bd ? 2 : 1) + (bd ? 4 : 0));
        if (ts === 'love' || ts === 'like') n.hop = 1;
        this.game.audio.play(ts === 'dislike' ? 'bump' : 'star');
        this.say([{ who: n.id, key: bd && ts !== 'dislike' ? 'isl.bday.thanks' : `isl.${n.id}.${ts}` }], shop);
      } }]);
      return;
    }
    shop();
  }

  celebrate(n) {
    n.hop = 1;
    this.confetti.burst(new THREE.Vector3(n.x, 2, n.z), 0, { colors: PARTY, count: 40, speed: 6, up: 4, life: 1.4, gravity: -6 });
    this.game.audio.play('fanfare');
  }

  completeQuest(id, qn) {
    const S = this.save;
    const q = NPCS[id].quests[qn];
    if (q.find) take(S, q.find, 1);
    else for (const [it, k] of this.asks.need(id, qn)) take(S, it, k);
    delete S.quests[id];
    const st = npcState(S, id);
    st.q = qn + 1;
    this.addPts(id, 10);
    this.game.ui.toast(t('isl.t.questDone'));
    this.grant(q.reward);
    if (id === 'hazel' && qn === 0) this.setTut(7);
  }

  // ---------- places ----------

  placeInfo(pl) {
    const p = this.game.roster.progress;
    if (OUTSIDE[pl.guest]) return t('isl.guestOut');
    if (pl.guest) return t('isl.guest') + this.worlds.cabinetInfo(pl.guest);
    if (pl.arcade) return this.arcade.info(pl.key); // a classic game's cabinet: your best (solo/arcade.js)
    switch (pl.key) {
      case 'lighthouse': return p.lighthouse?.flags?.finale ? t('isl.best.lhDone') : p.lighthouse ? t('isl.best.lh', { n: p.lighthouse.crystals || 0 }) : t('isl.best.new');
      case 'adventure': return p.adventure?.done3 ? t('isl.best.adv3') : p.adventure?.done2 ? t('isl.best.adv2') : p.adventure?.done ? t('isl.best.adv1') : p.adventure ? t('isl.best.adv', { n: p.adventure.scene || 1 }) : t('isl.best.new');
      case 'duckhunt': return p.duckhunt?.best ? t('isl.best.duck', { n: p.duckhunt.best }) : t('isl.best.new');
      case 'platformer': return p.skyhop ? t('isl.best.hop', { n: p.skyhop, m: SKYHOP_LEVELS.length }) : t('isl.best.new');
      case 'castle': { const w = (p.castleCampaign?.won || []).filter(Boolean).length; return w ? t('isl.best.castle', { n: w }) : t('isl.best.new'); }
      case 'guides': { const s = (p.guides?.stars || []).reduce((a, b) => a + (b || 0), 0); return s ? t('isl.best.guides', { n: s }) : t('isl.best.new'); }
      case 'breach': return p.breach?.done ? t('isl.best.breachDone') : p.breach?.bestBattles ? t('isl.best.breach', { n: p.breach.bestBattles, m: BATTLE_COUNT }) : t('isl.best.new');
      case 'school': return this.school.info();
      case 'keepsolo': { const k = p.keepSolo?.summary; return k?.deep ? t('isl.best.ksDeep', { n: k.deep, lv: k.best }) : k && (k.best > 1 || k.acts) ? t('isl.best.ks', { lv: k.best, n: k.acts }) : t('isl.best.new'); }
      default: return S_VISITED(this.save, pl.id) ? '' : t('isl.best.new');
    }
  }

  placeOpen(pl) {
    return !pl.lock || !!this.save.unlocks[pl.lock];
  }

  /** Go in: start the place's game (launch: { key, opts } instead, e.g. a game picked in the school house). */
  enterPlace(pl, launch = null) {
    if (this.launching) return;
    if (pl.school && !launch) { this.school.open(); return; } // the school house: pick a learning game first
    this.launching = true;
    const S = this.save;
    S.last = { place: pl.id, at: now() };
    S.visited = { ...(S.visited || {}), [pl.id]: true, ...(pl.guest ? { [pl.guest]: true, [`at-${pl.guest}`]: true } : {}) }; // (a guest game's door and its own place are one game)
    this.dirty = true;
    this.flush();
    if (pl.guest) this.game.launchGuest(pl.guest);
    else if (launch) this.game.startGame(launch.key, launch.opts || {});
    else this.game.startGame(pl.key, pl.opts || {});
  }

  // ---------- the player's actions ----------

  /** What [A] and [B] would do right now: { a: { text, fn }, b: { text, fn }, tile }. */
  interactions() {
    const P = this.player;
    const S = this.save;
    const out = { a: null, b: null, tile: null, hl: null };
    if (!P) return out;
    const fx = P.x + P.fx * 0.95, fz = P.z + P.fz * 0.95;
    const held = this.held;
    const nm = (k, v) => tFor(P.p, k, v);
    // a game that takes over [B] (throwing snowballs, searching the bushes)
    if (this.games.override(P, out, nm)) return this.fillDefaults(out, held);
    // up on a roof, a ledge, a rock or in the air: only what is up there (a chest, a bell), not the doors,
    // villagers or fields down below
    if (!this.indoors && (P.air || P.fy > this.map.floorAt(P.x, P.z, S.unlocks.bridge) + 1.0)) {
      if (!this.play.interactions(P, out, nm) && !this.hops.interactions(P, out, nm, true)) this.surprise.interactions(P, out, nm);
      if (!out.a) out.a = this.odd.heldAction(held?.id, nm); // the magic ball (magicball.js)
      return this.fillDefaults(out, held);
    }
    if (this.indoors) {
      this.bagUi.interactions(P, out, nm); // the storage chest
      if (!out.b) this.shelf.interactions(P, out, nm); // the trophy shelf
      if (!out.b) this.builder.interactions(P, out, nm);
      if (!out.b) out.b = { text: '', fn: () => this.openBag() };
      if (!out.a) out.a = { text: '', fn: () => this.doTool(held?.id, null) };
      return out;
    }
    // game places (the nearest: the Game Hall's cabinets and the Guest House's doors stand side by side)
    let door = null, nd = Infinity;
    for (const pl of this.map.places) {
      if (pl.id === 'burrow' && !S.unlocks.burrow) continue;
      const d = Math.hypot(P.x - pl.door.x, P.z - pl.door.z);
      if (d > (pl.cabinet !== undefined ? CAB_R : DOOR_R) || d >= nd) continue;
      if (pl.lock === 'mine' && !S.unlocks.mine) continue; // the rockfall below says what to do
      door = pl; nd = d;
    }
    for (const pl of door ? [door] : []) {
      if (this.placeOpen(pl)) {
        const fn = () => this.enterPlace(pl);
        out.a = { text: `${nm('isl.enter')} · ${t(`game.${pl.key}`)}`, fn };
        out.b = { text: '', fn };
      } else out.a = { text: t(`isl.locked.${pl.lock}`), fn: () => this.game.audio.play('bump') };
      return out;
    }
    // knocking on the door of someone who is at home (homes.js)
    if (this.puzzles.interactions(P, out, nm)) return this.fillDefaults(out, held); // a puzzle door (puzzles.js)
    if (this.homes.interactions(P, out, nm)) return this.fillDefaults(out, held);
    // a crab right at your feet that needs a hand wins over a villager standing by (crabs.js)
    if (this.crabs.interactions(P, out, nm, 1.25)) return this.fillDefaults(out, held);
    // townsfolk
    let best = null, bd = TALK_R;
    for (const n of this.npcs) {
      if (n.away || n.inside || n.doorAnim || this.festGame?.run) continue; // (nobody stops to chat in the middle of a festival game)
      const d = Math.hypot(P.x - n.x, P.z - n.z);
      if (d < bd) { bd = d; best = n; }
    }
    // two who disagree and wait for your word (village.js, smalltalk.js)
    const C = this.village.chat, wait = C?.phase === 'ask' && Math.hypot(P.x - (C.a.x + C.b.x) / 2, P.z - (C.a.z + C.b.z) / 2) < 3.6;
    if (wait) out.b = { text: nm('sm.join'), fn: () => this.smalltalk.join(C) };
    else if (best) {
      const name = t(`isl.npc.${best.id}`);
      out.b = { text: best.sleep ? t('isl.h.asleep', { name }) : nm('isl.h.talk', { name }), fn: () => this.talkTo(best), npc: best };
    }
    const near = (x, z, r = 1.7) => Math.hypot(fx - x, fz - z) < r || Math.hypot(P.x - x, P.z - z) < r;
    // the egg basket or the mystery pot stands a step from the shipping bin: at the basket, the basket wins
    // (play-test: walking up to the egg said "Shipping bin: hold a crop")
    if (!out.b) this.todayBoard.interactions(P, out, nm);
    // (an empty mailbox gives way to the Cinderpup, who lives next to it)
    // (turned to the mailbox with somebody to write to: the mailbox)
    const write = !S.mail.length && S.intro && this.post.others.length > 0, mbx = MAILBOX.x - P.x, mbz = MAILBOX.z - P.z;
    const toBox = write && (mbx * P.fx + mbz * P.fz) / (Math.hypot(mbx, mbz) || 1) > 0.8;
    if (!out.b && !S.mail.length && !toBox && this.worlds.has('soulspire')) this.worlds.pup.interactions(P, out, nm);
    if (!out.b && near(MAILBOX.x, MAILBOX.z)) out.b = S.mail.length ? { text: nm('isl.h.mail'), fn: () => this.openLetter() } : write ? { text: nm('post.h.write'), fn: () => this.post.open() } : S.photos?.length ? { text: nm('isl.h.album'), fn: () => this.photo.openAlbum() } : { text: t('isl.h.mailNone'), fn: () => this.game.audio.play('bump') };
    if (!out.b && near(BIN.x, BIN.z, 1.9)) {
      out.b = held && SELLABLE.has(ITEMS[held.id]?.kind) ? { text: nm('isl.h.ship', { item: itemName(held.id) }), fn: () => this.ship(held.id) } : { text: nm('isl.h.shipNone'), fn: () => this.game.audio.play('bump') };
    }
    if (!out.b && near(STORE.x, STORE.z + 3.2, 1.8)) {
      const rosa = this.npc('rosa');
      out.b = rosa.sleep ? { text: t('isl.h.asleep', { name: t('isl.npc.rosa') }), fn: () => this.talkTo(rosa) } : { text: nm('isl.h.shop'), fn: () => this.talkTo(rosa) };
    }
    // the barn, the workbench, the cottage door, the calendar board
    if (!out.b) this.ranch.interactions(P, out, nm);
    if (!out.b) this.builder.interactions(P, out, nm);
    if (!out.b) this.zipzap.interactions(P, out, nm); // Pip's gadget bench by the rocket
    if (!out.b) this.greenhouse.interactions(P, out, nm);
    if (!out.b) this.museum.interactions(P, out, nm);
    if (!out.b) this.story.interactions(P, out, nm);
    if (!out.b) this.seasons.interactions(P, out, nm);
    if (!out.b) this.seasons.shellAction(P, out, nm);
    if (!out.b) this.crabs.interactions(P, out, nm); // crabs to help, Crab Cove's sign and dance
    if (!out.b) this.hops.interactions(P, out, nm, false); // hop trails, chests, the lookout (hops.js)
    if (!out.b) this.surprise.interactions(P, out, nm); // the day's surprise (surprise.js)
    if (!out.b) this.todayBoard.interactions(P, out, nm);
    if (!out.b) this.village.interactions(P, out, nm); // Aunt Hazel's prize pumpkin
    if (!out.b) this.robot.interactions(P, out, nm); // Bolt: eggs for you, chores or rest
    if (!out.b) this.odd.interactions(P, out, nm); // the odd-adventure round's places and guests (odd.js)
    if (!out.b) this.events.interactions(P, out, nm); // a storm's finds, the ghost captain, the rainbow, the mystery // the egg basket or the mystery pot (today.js)
    if (!out.b) this.games.interactions(P, out, nm); // island mini-games (games.js)
    if (!out.b) this.play.interactions(P, out, nm); // villagers at play (play.js)
    // the Party Pier: the ferry to play together, and the badge board (ferry.js)
    if (!out.b) this.ferry.interactions(P, out, nm);
    // Shell Isle: the boat trip, and the palms, pools and treasure there
    if (!out.b) this.isle2.boatAction(P, out, nm);
    this.isle2.interactions(P, out, nm);
    // the dive boat's ladder
    if (!out.b && Math.hypot(P.x - (DIVE_BOAT.x - 1.0), P.z - (DIVE_BOAT.z + 1.1)) < 1.4) {
      out.b = S.sea.suit ? { text: nm('isl.h.dive'), fn: () => this.startDive() } : { text: t('isl.h.diveNeed'), fn: () => this.game.audio.play('bump') };
    }
    // the café (repair, stove, counter)
    if (!out.b) this.cafe.interactions(P, out, nm);
    // the bridge
    const bx = BRIDGE.x + BRIDGE.len / 2 + 0.4;
    if (!out.b && !S.unlocks.bridge && Math.hypot(P.x - bx, P.z - BRIDGE.z) < 2.4) {
      out.b = count(S, 'wood') ? { text: nm('isl.h.bridge', { n: S.unlocks.bridgeWood, m: BRIDGE_WOOD }), fn: () => this.giveWood() } : { text: t('isl.h.bridgeNeed', { n: S.unlocks.bridgeWood, m: BRIDGE_WOOD }), fn: () => this.readSign(SIGNS[0]) };
    }
    // pickups
    if (!out.b) {
      for (const b of this.branches) {
        if (b.g.visible && near(b.x, b.z, 1.4)) { out.b = { text: nm('isl.h.pick', { item: t('isl.i.wood') }), fn: () => this.pickBranch(b) }; break; }
      }
    }
    if (!out.b) {
      for (const [id, f] of Object.entries(this.finds)) {
        if (f.g.visible && near(f.x, f.z, 1.5)) { out.b = { text: nm('isl.h.pick', { item: t(`isl.i.${id}`) }), fn: () => this.pickFind(id) }; break; }
      }
    }
    if (!out.b) {
      for (const s of SIGNS) if (near(s.x, s.z, 1.3)) { out.b = { text: nm('isl.h.sign'), fn: () => this.readSign(s) }; break; }
    }
    // the wild berry bush on the meadow: a few berries once a day
    if (!out.b && near(BERRIES.x, BERRIES.z, 1.5) && !this.isle2?.here()) {
      out.b = S.berryDay === dayKey() ? { text: t('spr.h.picked'), fn: () => this.game.ui.toast(t('spr.h.picked'), 1400) } : { text: nm('spr.h.berries'), fn: () => this.pickBerries() };
    }
    // the rockfall (the Zip-Zap's rock buster breaks it)
    if (!S.unlocks.mine && Math.hypot(P.x - ROCKFALL.x, P.z - ROCKFALL.z) < 3.4) {
      const zip = held?.id === 'zipzap';
      out.a = zip && S.unlocks.rockBuster ? { text: nm('isl.h.rocks'), fn: () => this.hitRocks(), ok: true, zz: { kind: 'break', pos: new THREE.Vector3(ROCKFALL.x, heightAt(ROCKFALL.x, ROCKFALL.z) + 1.8, ROCKFALL.z + 1.2) } }
        : { text: t(S.unlocks.rockBuster ? 'zz.h.holdZipRocks' : 'isl.h.rocksNeed', { bag: this.zapKey() }), fn: () => this.game.audio.play('bump') };
    }
    // ore rocks, big boulders, tall grass and trees (zipzap.js), the winter sled
    if (!out.a) out.a = this.zipzap.gatherAction(P, held?.id, nm);
    this.seasons.sled.interactions(P, out, nm);
    // fishing, and the books
    if (!out.a && held?.id === 'rod') {
      const spot = this.fishSpot();
      if (spot) out.a = { text: nm('isl.h.cast'), fn: () => { this.mode = 'fish'; this.fishing.start(spot.where, spot.x, spot.z); }, ok: true };
    }
    if (!out.a && held?.id === 'fishlog') out.a = { text: nm('isl.h.log'), fn: () => this.openLog() };
    if (!out.a && held?.id === 'camera') out.a = { text: nm('isl.h.photo'), fn: () => this.photo.start() };
    if (!out.a) out.a = this.odd.heldAction(held?.id, nm); // the magic ball (magicball.js)
    if (!out.a && held?.id === 'album') out.a = { text: nm('isl.h.albumBook'), fn: () => this.photo.openAlbum() };
    if (!out.a && held?.id === 'recipes') out.a = { text: nm('isl.h.book'), fn: () => this.cafe.openCook(true) };
    // the field: the tile in front (with the Zip-Zap's long reach also the one behind it, when the first
    // has nothing to do)
    if (!out.a) {
      const tiles = [];
      for (const d of held?.id === 'zipzap' ? this.zipzap.reaches() : [0.9]) {
        const tl = tileAt(P.x + P.fx * (d + 0.05), P.z + P.fz * (d + 0.05), !!S.unlocks.greenhouse);
        if (tl && !tiles.some((x) => x.key === tl.key)) tiles.push(tl);
      }
      let pick = null;
      for (const tile of tiles) {
        const a = this.fieldAction(tile, held, nm);
        if (!pick) pick = { tile, a };
        if (a?.ok) { pick = { tile, a }; break; }
      }
      if (pick) {
        out.tile = pick.tile;
        out.a = pick.a;
        out.hl = out.a?.ok ? 0x9ff07a : out.a?.bad ? 0xff8fa8 : 0xffffff;
      }
    }
    return this.fillDefaults(out, held);
  }

  /** What [B] does on one field tile with what you hold (the Zip-Zap picks the action by the tile). */
  fieldAction(tile, held, nm) {
    const S = this.save;
    const tl0 = this.farm.tile(tile.c, tile.r, tile.f);
    const tl = tl0 && !tl0.grass ? tl0 : null; // grass under a sprinkler counts as untilled
    const weed = this.farm.hasWeed(tile.c, tile.r, tile.f);
    const stage = tl ? stageOf(tl) : -1;
    const id = held?.id, it = ITEMS[id], zip = id === 'zipzap';
    const c = tileCenter(tile.c, tile.r, tile.f);
    const pos = new THREE.Vector3(c.x, heightAt(c.x, c.z) + 0.4, c.z);
    const zz = (kind) => ({ kind, pos });
    const wet = !!tl && tl.wetUntil > now();
    let a = null;
    if (stage === 3) a = { text: nm('isl.h.harvest'), fn: () => this.doHarvest(tile), ok: true, zz: zz('harvest') };
    else if (tl0?.obj) a = { text: nm('isl.h.takeObj', { item: itemName(tl0.obj) }), fn: () => this.takeFarmObj(tile), ok: true };
    else if (FARM_OBJS.includes(id) && !weed && !tl?.crop) a = { text: nm('isl.h.placeObj', { item: itemName(id) }), fn: () => this.placeFarmObj(tile, id), ok: true };
    else if (weed) a = zip ? { text: nm('isl.h.cut'), fn: () => this.doZap('cut', tile), ok: true, zz: zz('cut') } : { text: t('isl.h.weed', { bag: this.zapKey() }), fn: () => this.game.audio.play('bump'), bad: true };
    else if (zip) {
      if (!tl) a = { text: nm('isl.h.till'), fn: () => this.doZap('till', tile), ok: true, zz: zz('till') };
      else if (!wet) a = { text: nm('isl.h.water'), fn: () => this.doZap('water', tile), ok: true, zz: zz('water') };
      else if (!tl.crop) a = { text: t('zz.h.wetSoil', { bag: this.bagKey() }), fn: () => this.zipzap.fizzle() };
    } else if (it?.kind === 'seed' && tl && !tl.crop && !this.canPlantHere(tile, it.crop)) a = { text: this.offSeasonText(it.crop), fn: () => this.offSeason(it.crop), bad: true };
    else if (it?.kind === 'seed') a = tl && !tl.crop ? { text: nm('isl.h.plant', { item: itemName(id) }), fn: () => this.doPlant(tile, id), ok: true } : !tl ? { text: t('isl.t.tillFirst'), fn: () => this.game.audio.play('bump'), bad: true } : null;
    else if (!tl) a = { text: t('isl.h.pickTool', { bag: this.zapKey() }), fn: () => this.game.audio.play('bump') };
    if (tl?.crop && stage < 3) {
      const crop = itemName(tl.crop);
      // outside, crops nearly sleep at night (farm.js); the greenhouse keeps going
      const info = wet ? t(!tile.f && cropNight() ? 'isl.h.growingNight' : 'isl.h.growing', { item: crop, m: minutesLeft(tl) }) : t('isl.h.dry', { item: crop });
      a = a?.ok ? { ...a, text: `${a.text} · ${info}` } : { text: info, fn: a?.fn || (() => (zip ? this.zipzap.fizzle() : this.game.audio.play('dash'))) };
    }
    return a;
  }

  /** With nothing special around: the bag (b) and a swing of the held tool (a). */
  fillDefaults(out, held) {
    if (!out.b) out.b = { text: '', fn: () => this.openBag() };
    if (!out.a) out.a = { text: '', fn: () => this.doTool(held?.id, null) };
    return out;
  }

  /**
   * The one [B] "use" action out of what interactions() found: b is talking, picking up, doors and shops;
   * a is the held tool. Things and places win over the tool; a villager wins only when you face them.
   */
  useAction(ia) {
    const { a, b } = ia;
    if (b?.text && a?.text) {
      // places and things (sail, sign, bin, mailbox, shop, knock...) win; a villager only when you face them
      const P = this.player, n = b.npc;
      if (!n || !a.ok) return b;
      const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz) || 1;
      return (dx * P.fx + dz * P.fz) / d > 0.5 ? b : a;
    }
    if (b?.text) return b;
    return a || null;
  }

  /** How this player opens the bag: "Tab" on a keyboard, the D-pad up on a gamepad. */
  bagKey(long = false) {
    const p = this.player?.p;
    const pad = p && this.game.input.get(p.deviceId)?.type === 'gamepad';
    return tFor(p, long ? (pad ? 'isl.bagHow.pad' : 'isl.bagHow.kb') : pad ? 'isl.key.bagPad' : 'isl.key.bagKb');
  }

  /** How to take the Zip-Zap in hand: its hotbar key (1-9, or the pad's hotbar buttons), else how to open the bag. */
  zapKey() {
    const it = this.save.inv.find((x) => x.id === 'zipzap');
    if (!it || !(it.slot >= 0 && it.slot < 9)) return this.bagKey();
    return this.onPad ? tFor(this.player?.p, '[ITEMS]') : String(it.slot + 1);
  }

  get onPad() {
    return this.playerDevice?.type === 'gamepad';
  }

  /** The player's device (gamepads: btnPressed has the D-pad, Start, LB/RB... by name). */
  get playerDevice() {
    const p = this.player?.p;
    return p ? this.game.input.get(p.deviceId) : null;
  }

  /**
   * Game speed ("Help me play", main.js) slows the island's activities, not walking about or its menus:
   * a hop trail run, fishing, the mini-games, sledding.
   */
  get speedable() {
    return !!(this.hops?.run && !this.hops.run.done) || ['fish', 'game', 'sled', 'hopgo', 'puzzle', 'tea', 'spell', 'oddgame'].includes(this.mode);
  }

  /** Gamepad layout (input.js): the island's own, except while the profile picker (a shared menu) is up. */
  get padLayout() {
    return this.profilePicker ? 'default' : this.mode === 'puzzle' ? 'arcade' : 'island';
  }

  /**
   * You emoted (core/emotes.js): villagers near you react (play.js), and the farm animals (animals.js), your
   * crab friend and the crabs at Crab Cove (crabs.js) and Mitten the cat. heart: little hearts, wave: a wave
   * back, dance: they dance along, laugh: a giggle.
   */
  reactToEmote(kind) {
    const P = this.player;
    if (!P) return 0;
    let n = this.play.onEmote(kind);
    n += this.ranch.onEmote(kind, P);
    n += this.crabs.onEmote(kind, P);
    n += this.worlds.onEmote(kind, P);
    const cat = this.life?.cat?.group;
    if (cat?.visible && Math.hypot(cat.position.x - P.x, cat.position.z - P.z) < 6) {
      const top = cat.position.clone().setY(cat.position.y + 0.9);
      if (kind === 'heart') this.emotes.heartsAt(top, 2); else this.emotes.floatText(top, t('emote.a.cat'), { css: '#ff9f1c', delay: 0.3 });
      n++;
    }
    if (n) this.later(0.35, () => this.game.audio.play(kind === 'laugh' ? 'emoteLaugh' : 'bubble'));
    return n;
  }

  /** [B] in walk mode (E / X): use. */
  useButton(inp, dt, use) {
    if (inp.bPressed) use?.fn();
  }

  /**
   * [A]: jump. The bean jumps about a meter high and three meters far: onto stumps, crates, rocks and
   * ledges (hops.js). Forgiving: a jump still works a moment after walking off an edge, and a press just
   * before landing jumps again on landing.
   */
  jump() {
    const P = this.player;
    if (!P) return;
    if (P.air && !(P.coyote > 0)) { P.buffer = 0.14 * timingScale(P.p); return; }
    if (!P.air && this.slideDir(P, this.walkState)) return; // no foothold on a cliff face: no hopping up it
    // the hop starts here (a jump just after walking off an edge keeps the edge as its start)
    if (!P.air) P.takeoff = P.safe ? { ...P.safe } : { x: P.x, z: P.z, fy: P.fy };
    P.air = true;
    P.coyote = 0;
    P.buffer = 0;
    P.vy = JUMP_V * (this.odd?.modes.fx().jump ?? 1); // (Sporty mode jumps bigger: modes.js)
    P.peak = P.fy;
    P.ch.squash(0.72);
    this.game.audio.play('jump');
    this.worlds?.onJump(P); // the Cinderpup hops along
    this.crabs?.onJump(); // a crab friend dances when you jump
    this.play?.onJump(); // villagers nearby wave (play.js)
    this.odd?.modes.onJump();
  }

  /** Jump physics in the other modes (talking, a panel...): a hop always lands, nothing moves sideways. */
  updateJump(dt) {
    const P = this.player;
    if (!P || this.mode === 'walk' || this.mode === 'sled' || this.mode === 'sail') return;
    this.groundCheck(P, this.walkState); // (a scene may move you while it talks)
    if (P.air) this.updateVertical(P, dt, this.walkState);
  }

  /**
   * Height (the bean can jump): P.fy is where the feet are; P.air while jumping or falling. P.y stays the
   * height you stand on (it follows a fall down, not a jump up: the camera and the other code use it) and
   * P.jy = P.fy - P.y is drawn on top. Standing spots come from map.supportAt: the ground, decks, and the
   * tops of stumps, crates, rocks, ledges and roofs (map.platform, hops.js).
   */
  updateVertical(P, dt, st) {
    const map = this.map;
    if (!P.air) {
      const s = map.supportAt(P.x, P.z, P.fy, st);
      if (s.y >= P.fy - SNAP) {
        P.fy = s.y;
        P.on = s.plat;
        if (!s.water) P.safe = { x: P.x, z: P.z, fy: s.y, plat: s.plat };
      } else {
        // walked off an edge: fall (a jump still works for a moment, not when sliding down a cliff face)
        P.air = true;
        P.vy = 0;
        P.coyote = P.slid ? 0 : 0.12 * timingScale(P.p); // forgiving timing ("Help me play") makes it longer
        P.peak = P.fy;
        P.takeoff = P.safe ? { ...P.safe } : { x: P.x, z: P.z, fy: P.fy };
      }
    }
    if (P.air) {
      P.coyote = Math.max(0, (P.coyote || 0) - dt);
      P.buffer = Math.max(0, (P.buffer || 0) - dt);
      const prev = P.fy;
      P.vy -= GRAVITY * (this.sites?.gravity(P) ?? 1) * dt; // (light round Starhop's little planet)
      P.fy += P.vy * dt;
      P.peak = Math.max(P.peak ?? P.fy, P.fy);
      const s = map.supportAt(P.x, P.z, Math.max(prev, P.fy), st);
      if (P.vy <= 0 && P.fy <= s.y) {
        if (s.water) this.splash(P);
        else this.land(P, s, prev);
      }
    }
    P.standY = P.air ? Math.min(P.standY ?? P.fy, P.fy) : P.fy;
    P.y = P.standY;
    P.jy = P.fy - P.y;
    P.sy = P.y;
  }

  /** Feet on something again. */
  land(P, s, prevFy) {
    const fell = (P.peak ?? prevFy) - s.y;
    P.fy = s.y;
    P.vy = 0;
    P.air = false;
    P.on = s.plat;
    P.ch.squash(fell > 2 ? 0.55 : 0.7);
    this.game.audio.play('land');
    this.puffs.burst(new THREE.Vector3(P.x, s.y + 0.1, P.z), 0xffffff, { count: fell > 2 ? 10 : 5, speed: 1.6, up: 0.6, size: 0.22, life: 0.4 });
    P.safe = { x: P.x, z: P.z, fy: s.y, plat: s.plat };
    this.hops?.onLand(P, s.plat); // hop trails: off the trail puts you back
    this.games?.onLand(P, s.plat); // leaf piles in autumn
    if (P.buffer > 0) { P.buffer = 0; this.jump(); }
  }

  /** Into the water (or off a hop trail): a little splash, then back where that hop started. */
  splash(P, color = 0x9fe4ff) {
    const at = new THREE.Vector3(P.x, Math.max(P.fy, SEA_Y) + 0.1, P.z);
    this.puffs.burst(at, color, { count: 14, speed: 3, up: 3, size: 0.3, life: 0.6 });
    this.game.audio.play(color === 0x9fe4ff ? 'splat' : 'boing');
    this.putBack(P);
  }

  /** Back to the start of the last hop (with a poof). */
  putBack(P) {
    const to = P.takeoff || P.safe || { x: P.x, z: P.z, fy: this.map.floorAt(P.x, P.z, this.walkState.bridge) };
    P.x = to.x; P.z = to.z; P.fy = to.fy;
    P.air = false; P.vy = 0; P.coyote = 0; P.buffer = 0;
    P.lx = P.x; P.lz = P.z;
    P.standY = P.fy;
    P.ch.squash(0.7);
    this.puffs.burst(new THREE.Vector3(P.x, P.fy + 0.5, P.z), 0xffffff, { count: 10, speed: 2.5, size: 0.3, life: 0.5 });
    this.hops?.onPutBack(P);
  }

  swingTool() {
    this.swing = 1;
    this.player.ch.squash(0.85);
  }

  /** [B] with nothing to work on: the Zip-Zap fizzles, anything else is a little swing. */
  doTool(id) {
    if (id === 'zipzap') this.zipzap.fizzle();
    else { this.swingTool(); this.game.audio.play('dash'); }
  }

  /** The tiles a beam covers: one, three in a row (across the way you face) or 3x3 (Pip's wide beam). */
  areaTiles(tile, area) {
    const out = [tile];
    if (area === 1) {
      const side = Math.abs(this.player.fx) > Math.abs(this.player.fz) ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
      for (const [dc, dr] of side) out.push({ c: tile.c + dc, r: tile.r + dr, f: tile.f });
    } else if (area >= 2) {
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) if (dc || dr) out.push({ c: tile.c + dc, r: tile.r + dr, f: tile.f });
    }
    const F = (tl) => FIELDS[tl.f || 0];
    return out.filter((tl) => tl.c >= 0 && tl.r >= 0 && tl.c < F(tl).cols && tl.r < F(tl).rows);
  }

  /** The Zip-Zap on a field tile: till, water or cut (a beam, then the farm does the work). */
  doZap(kind, tile) {
    const S = this.save, at = now();
    const c0 = tileCenter(tile.c, tile.r, tile.f);
    const pos = new THREE.Vector3(c0.x, heightAt(c0.x, c0.z) + 0.3, c0.z);
    if (!this.zipzap.fire(kind, pos)) return;
    const area = this.zipzap.areaFor(kind);
    const burst = (tl, col, o) => { const c = tileCenter(tl.c, tl.r, tl.f); this.puffs.burst(new THREE.Vector3(c.x, heightAt(c.x, c.z) + 0.4, c.z), col, o); };
    if (kind === 'till') {
      let any = false;
      for (const tl of this.areaTiles(tile, area)) {
        const r = this.farm.till(tl.c, tl.r, at, tl.f);
        if (r === 'tilled') { any = true; burst(tl, 0xa8703f, { count: 10, speed: 3, size: 0.3, life: 0.6 }); }
        else if (r === 'weedFirst' && tl === tile) { this.game.ui.toast(t('isl.t.weedFirst')); this.game.audio.play('bump'); }
      }
      if (any && S.tut === 1) this.setTut(2);
    } else if (kind === 'water') {
      let any = false;
      for (const tl of this.areaTiles(tile, area)) {
        if (this.farm.water(tl.c, tl.r, at, tl.f)) { any = true; burst(tl, 0x6fd0ff, { count: 10, speed: 2, up: 1, size: 0.18, life: 0.6, gravity: -12 }); }
      }
      if (any && S.tut === 3 && Object.values(S.tiles).some((tl) => tl.crop && tl.wetUntil > at)) this.setTut(4);
    } else if (kind === 'cut') {
      if (this.farm.cut(tile.c, tile.r, at)) {
        burst(tile, 0x6fbf4a, { count: 12, speed: 3, size: 0.25, life: 0.6 });
        if (Math.random() < 0.35) {
          const seed = Math.random() < 0.6 ? 'radishSeed' : 'carrotSeed';
          give(S, seed, 1);
          this.game.ui.toast(t('isl.t.drop', { item: itemName(seed) }));
        }
      }
    }
    this.markDirty();
  }

  placeFarmObj(tile, id) {
    if (!this.farm.placeObj(tile.c, tile.r, id, now(), tile.f)) { this.game.audio.play('bump'); return; }
    take(this.save, id, 1);
    this.swingTool();
    const { x, z } = tileCenter(tile.c, tile.r, tile.f);
    this.puffs.burst(new THREE.Vector3(x, heightAt(x, z) + 0.4, z), 0xffffff, { count: 10, speed: 3, size: 0.3 });
    this.game.audio.play('land');
    if (id === 'sprinkler') this.game.ui.toast(t('isl.t.sprinkler'), 2400);
    this.markDirty();
  }

  takeFarmObj(tile) {
    const id = this.farm.takeObj(tile.c, tile.r, now(), tile.f);
    if (!id) return;
    give(this.save, id, 1);
    this.game.audio.play('pop');
    this.markDirty();
  }

  /** Outside, seeds only go in during their season (radishes and carrots grow all year). */
  canPlantHere(tile, crop) {
    return !!tile.f || inSeason(crop, this.seasons.season);
  }

  offSeasonText(crop) {
    const list = CROPS[crop].seasons.map((sn) => t(`isl.seasonIn.${sn}`)).join(t('isl.or'));
    return t(this.save.unlocks.greenhouse ? 'isl.h.offSeasonGh' : 'isl.h.offSeason', { item: itemName(crop), list });
  }

  offSeason(crop) {
    const txt = this.offSeasonText(crop);
    this.game.ui.toast(txt, 2600);
    this.game.audio.play('bump');
  }

  doPlant(tile, seedId) {
    const S = this.save;
    const crop = ITEMS[seedId].crop;
    if (this.farm.plant(tile.c, tile.r, crop, now(), tile.f) !== 'planted') return;
    take(S, seedId, 1);
    this.seasons.onPlant();
    this.swingTool();
    const { x, z } = tileCenter(tile.c, tile.r, tile.f);
    this.puffs.burst(new THREE.Vector3(x, heightAt(x, z) + 0.3, z), 0x7a4a2e, { count: 6, speed: 2, size: 0.2, life: 0.5 });
    this.game.audio.play('pop');
    if (S.tut === 2) this.setTut(3);
    // already wet (watered before planting, rain, a sprinkler): the watering step is done too
    if (S.tut === 3 && this.farm.tile(tile.c, tile.r, tile.f)?.wetUntil > now()) this.setTut(4);
    if (!count(S, seedId)) this.game.ui.toast(t('isl.t.noSeeds'));
    this.markDirty();
  }

  doHarvest(tile) {
    const S = this.save;
    const { x, z } = tileCenter(tile.c, tile.r, tile.f);
    // with the Zip-Zap in hand a harvest beam picks it (it never fails: no cool-down wait for crops)
    if (this.held?.id === 'zipzap') { this.zipzap.cool = 0; this.zipzap.fire('harvest', new THREE.Vector3(x, heightAt(x, z) + 0.5, z)); }
    const crop = this.farm.harvest(tile.c, tile.r, now(), tile.f);
    if (!crop) return;
    give(S, crop, 1);
    S.stats.harvested++;
    this.village.onHarvest();
    this.swingTool();
    // a scarecrow nearby sometimes finds one more
    if (this.farm.nearScarecrow(tile.c, tile.r, tile.f) && Math.random() < 0.3) {
      give(S, crop, 1);
      S.stats.harvested++;
      this.later(0.5, () => this.game.ui.toast(t('isl.t.scarecrow', { item: itemName(crop) }), 2000));
    }
    this.confetti.burst(new THREE.Vector3(x, heightAt(x, z) + 0.8, z), 0, { count: 18, speed: 4, up: 4, colors: [CROPS[crop].color, 0xffffff, 0x9be05a], life: 0.9, gravity: -10 });
    this.game.audio.play('star');
    this.game.ui.toast(t('isl.t.harvest', { item: itemName(crop) }));
    if (S.tut <= 5 && S.tut >= 4) this.setTut(6);
    // select what was just picked, so it is easy to ship or show
    if (S.tut === 6 && S.inv.some((it) => it.id === crop && it.slot < HOTBAR)) this.selectItem(crop);
    this.markDirty();
  }

  ship(id) {
    const S = this.save;
    const n = count(S, id);
    if (!n) return;
    take(S, id, n);
    const coins = n * ITEMS[id].sell;
    S.coins += coins;
    S.stats.shipped += n;
    S.stats.earned += coins;
    const lid = this.map.bin.userData.lid;
    lid.rotation.x = -0.8;
    this.later(0.4, () => { lid.rotation.x = 0; });
    this.confetti.burst(new THREE.Vector3(BIN.x, 1.4, BIN.z), 0, { count: 20, speed: 4, up: 4, colors: [0xffd23f, 0xffe47a], life: 1, gravity: -9 });
    this.game.audio.play('coin');
    this.game.ui.toast(t('isl.t.shipped', { n, item: itemName(id), coins }), 2200);
    if (S.tut === 6) this.setTut(7);
    this.markDirty();
  }

  pickBranch(b) {
    this.save.branches[b.i] = now();
    b.g.visible = false;
    give(this.save, 'wood', 1);
    this.puffs.burst(new THREE.Vector3(b.x, 0.4, b.z), 0xc68a52, { count: 8, speed: 3, size: 0.25 });
    this.game.audio.play('pop');
    this.game.ui.toast(t('isl.t.wood'));
    this.markDirty();
  }

  pickFind(id) {
    this.save.found[id] = true;
    give(this.save, id, 1);
    const f = this.finds[id];
    f.g.visible = false;
    this.confetti.burst(new THREE.Vector3(f.x, 1, f.z), 0, { colors: PARTY, count: 30, speed: 5, up: 4, life: 1.2, gravity: -6 });
    this.game.audio.play('star');
    const txt = t('isl.t.found', { item: t(`isl.i.${id}`) });
    this.game.ui.toast(txt, 2200);
    this.markDirty();
  }

  /** The wild berry bush (map.js SPREAD): two berries, once a day. */
  pickBerries() {
    this.save.berryDay = dayKey();
    give(this.save, 'wildBerry', 2);
    this.swingTool();
    this.puffs.burst(new THREE.Vector3(BERRIES.x, 0.9, BERRIES.z), 0xd94a6a, { count: 10, speed: 2.5, size: 0.18, life: 0.5 });
    this.game.audio.play('pop');
    this.game.ui.toast(t('spr.t.berries'), 2000);
    this.markDirty();
  }

  giveWood() {
    const S = this.save;
    const n = Math.min(count(S, 'wood'), BRIDGE_WOOD - S.unlocks.bridgeWood);
    if (n <= 0) return;
    take(S, 'wood', n);
    S.unlocks.bridgeWood += n;
    this.game.audio.play('land');
    this.puffs.burst(new THREE.Vector3(BRIDGE.x, 0.8, BRIDGE.z), 0xc68a52, { count: 16, speed: 4, size: 0.35 });
    if (S.unlocks.bridgeWood >= BRIDGE_WOOD) this.unlock('bridge');
    else this.game.ui.toast(t('isl.h.bridgeNeed', { n: S.unlocks.bridgeWood, m: BRIDGE_WOOD }));
    this.markDirty();
  }

  hitRocks() {
    const S = this.save;
    if (!this.zipzap.fire('break', new THREE.Vector3(ROCKFALL.x, heightAt(ROCKFALL.x, ROCKFALL.z) + 1.2, ROCKFALL.z + 1.2))) return;
    const need = this.zipzap.hitsFor('rockfall');
    S.unlocks.mineHits++;
    this.puffs.burst(new THREE.Vector3(ROCKFALL.x, 1, ROCKFALL.z), 0xbdb8cf, { count: 10, speed: 4, size: 0.4 });
    this.game.audio.play('bump');
    const k = 1 - S.unlocks.mineHits / need;
    this.map.rockfall.scale.set(1, Math.max(0.2, k), 1);
    if (S.unlocks.mineHits >= need) this.unlock('mine');
    else this.game.ui.toast(t('isl.t.rock', { n: need - S.unlocks.mineHits }));
    this.markDirty();
  }

  readSign(s) {
    this.say([{ key: s.when?.(this.save) ? s.key2 : s.key, vars: { m: BRIDGE_WOOD } }]);
  }

  // ---------- bag, shop and mail ----------

  /** The bag panel (bagui.js): bag rows and the hotbar. */
  openBag() {
    this.bagUi.show(false);
  }

  openShop() {
    this.mode = 'shop';
    this.shop = { tab: 0, i: 0, t: 0 };
    this.renderShop();
  }

  shopRows() {
    const S = this.save;
    if (this.shop.tab === 0) {
      return shopStock(S).map((id) => ({ id, price: Math.max(1, Math.round(ITEMS[id].buy * (S.unlocks.discount ? 0.8 : 1))), sub: ITEMS[id].kind === 'seed' ? `${t(`isl.grow.${ITEMS[id].crop}`)} · ${t('isl.grow.night')}` : ITEMS[id].kind === 'pack' ? t('zb.pack.sub', { n: ITEMS[id].rows * 9 + 9 }) : '' }));
    }
    const seen = new Set(); // (one row per thing, even when it is in two stacks)
    return [...S.inv].sort((a, b) => a.slot - b.slot).filter((it) => ITEMS[it.id]?.sell && ITEMS[it.id].kind !== 'tool' && !seen.has(it.id) && seen.add(it.id)).map((it) => ({ id: it.id, price: ITEMS[it.id].sell, sub: '' }));
  }

  renderShop() {
    const S = this.save, sh = this.shop;
    const rows = this.shopRows();
    sh.i = Math.min(sh.i, Math.max(0, rows.length - 1));
    const start = Math.max(0, Math.min(sh.i - 4, rows.length - 8));
    const list = rows.slice(start, start + 8).map((r, k) => `<div class="isl-row ${start + k === sh.i ? 'on' : ''}">${icon(r.id)}<div>${esc(cap(itemName(r.id)))} ${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</div>
      <small>${esc(t('isl.shop.owned', { n: count(S, r.id) }))}</small><div class="p">${icon('coin')}${r.price}</div></div>`).join('');
    this.hud.setPanel(`<h2>${esc(t('isl.shop.title'))}</h2>
      <div class="isl-tabs"><span class="${sh.tab === 0 ? 'on' : ''}">${esc(t('isl.shop.buy'))}</span><span class="${sh.tab === 1 ? 'on' : ''}">${esc(t('isl.shop.sell'))}</span>
      <span>${icon('coin').replace('isl-ico', 'isl-ico" style="width:1.2em;height:1.2em;display:inline-block;vertical-align:-3px')} ${S.coins}</span></div>
      <div class="isl-rows">${list || `<div class="isl-foot">${esc(t('isl.shop.empty'))}</div>`}</div>
      <div class="isl-foot">${esc(tFor(this.player?.p, 'isl.shop.hint'))}</div>`);
  }

  updateShop(inp, dt) {
    const sh = this.shop, S = this.save;
    sh.t += dt;
    if (inp.stepX) { sh.tab = inp.stepX > 0 ? 1 : 0; sh.i = 0; this.game.audio.play('select'); this.renderShop(); }
    if (inp.stepY) { const rows = this.shopRows(); sh.i = THREE.MathUtils.clamp(sh.i - inp.stepY, 0, Math.max(0, rows.length - 1)); this.game.audio.play('select'); this.renderShop(); }
    if (sh.t < 0.25) return;
    if (inp.cPressed) { this.mode = 'walk'; this.hud.setPanel(null); this.npc('rosa').talking = false; if (S.tut === 7) this.setTut(8); this.markDirty(); return; }
    if (inp.bPressed || (this.onPad && inp.aPressed)) { // E / X, or A on a gamepad (B leaves)
      const r = this.shopRows()[sh.i];
      if (!r) return;
      if (sh.tab === 0) {
        if (S.coins < r.price) { this.game.ui.toast(t('isl.t.noCoins')); this.game.audio.play('bump'); return; }
        S.coins -= r.price;
        if (ITEMS[r.id].kind === 'gear') S.sea[r.id] = true;
        else if (ITEMS[r.id].kind === 'animal') this.ranch.addAnimal(r.id);
        else if (ITEMS[r.id].kind === 'pack') S.bagRows = Math.max(S.bagRows ?? 2, ITEMS[r.id].rows); // a bigger backpack: one more row
        else give(S, r.id, 1);
        const got = ITEMS[r.id].kind === 'pack' ? t('zb.t.pack', { n: 9 + 9 * S.bagRows }) : t('isl.t.bought', { item: itemName(r.id) });
        this.game.ui.toast(got, ITEMS[r.id].kind === 'pack' ? 2400 : 900);
      } else {
        take(S, r.id, 1);
        S.coins += r.price;
        S.stats.shipped++;
        S.stats.earned += r.price;
        this.game.ui.toast(t('isl.t.sold', { item: itemName(r.id), coins: r.price }), 900);
      }
      if (S.tut === 7) this.setTut(8);
      this.game.audio.play('coin');
      this.markDirty();
      this.renderShop();
    }
  }

  openLetter() {
    const S = this.save;
    const r = S.mail[0];
    if (!r) return;
    if (r.post) { this.post.read(r); return; }
    this.mode = 'letter';
    this.letterT = 0;
    const gifts = [...(r.items || []).map(([id, n]) => `<div>${icon(id)}${esc(cap((n > 1 ? `${n} ` : '') + itemName(id)))}</div>`),
      ...(r.deco ? [`<div>${icon('deco')}${esc(t(`isl.d.${r.deco}`))}</div>`] : []), ...(r.coins ? [`<div>${icon('coin')}${r.coins}</div>`] : [])].join('') + coopBadgeGifts(r);
    const body = t(`isl.mail.${r.id}`, { name: this.playerName, ...(r.games || r.badges ? coopMailVars(r) : {}), ...(r.news ? OtherWorlds.letterVars(r) : {}), ...(rv(r.vars) || {}) });
    const card = r.id === 'postcard' ? this.photo.letterHtml(r) : '';
    this.hud.setPanel(`<h2>${esc(t(r.id === 'postcard' ? 'isl.photo.title' : 'isl.mail.title', { name: this.playerName }))}</h2>
      ${card}<div class="isl-letter">${esc(body)}<div class="from">${esc(t('isl.mail.from', { name: t(`isl.from.${r.from}`) }))}</div></div>
      <div class="isl-gifts">${gifts}</div><div class="isl-foot">${esc(tFor(this.player?.p, r.id === 'postcard' || !gifts ? 'isl.ok' : 'isl.mail.hint'))}</div>`);
    // a letter is read in its writer's voice (games' letters: the villager who runs that game)
    const from = r.from === 'lh' || r.from === 'cave' ? 'bram' : r.from === 'adv' ? 'grumbleton' : r.from === 'hop' ? 'pip' : r.from;
    speak(body, NPCS[from] ? `isl.${from}` : from === 'merchant' || from === 'skye' || Odd.speaks(from) ? `isl.${from}` : 'narrator');
    this.game.audio.play('select');
    const mb = this.map.mailbox.userData;
    mb.letter.visible = false;
  }

  updateLetter(inp, dt) {
    this.letterT += dt;
    if (this.letterT < 0.35 || !(inp.aPressed || inp.bPressed || inp.cPressed)) return;
    const r = this.save.mail.shift();
    this.hud.setPanel(null);
    this.mode = 'walk';
    this.grant({ items: r.items, coins: r.coins, deco: r.deco });
    if (this.save.mail.length) this.later(0.4, () => this.openLetter());
  }

  // ---------- the sea: fishing, diving, the fish log ----------

  /** Water in front of the player to fish in: { where, x, z } or null. */
  fishSpot() {
    const P = this.player;
    const st = this.walkState;
    const deck = this.map.deckAt(P.x, P.z, st.bridge);
    for (const d of [3.2, 4.4, 2.2, 1.4]) {
      const x = P.x + P.fx * d, z = P.z + P.fz * d;
      if (heightAt(x, z) > -0.55 || this.map.deckAt(x, z, st.bridge)) continue;
      const where = z > 150 ? this.isle2.fishWhere(x, z) : deck?.boat ? 'boat' : Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.8 ? 'pond' : riverDist(x, z) < 4 && z < 34 ? 'river' : 'pier';
      return { where, x, z };
    }
    return null;
  }

  /** Called by the fishing game when it ends (id = the fish, or null). */
  afterFish(id) {
    if (id) this.seasons.onFish();
    if (id) this.tour.onFish(id);
    this.village.onFish(id); // the fishing contest, a new fish someone hears about
    this.markDirty();
  }

  /** Grumbleton's fishing lines: the rod, then the dive suit for three fish. */
  seaTalk(n, L) {
    const S = this.save;
    if (!S.intro) return null;
    if (count(S, 'seaChart') && !S.isle2.chart) {
      return {
        lines: [L('chart1', null, () => this.celebrate(n)), L('chart2'), L('chart3')],
        after: () => { this.isle2.learnChart(); this.game.ui.toast(t('isl.t.chart'), 2800); },
      };
    }
    if (!S.sea.rod) {
      return {
        lines: [L('rod1', null, () => { n.hop = 1; }), L('rod2'), L('rod3')],
        after: () => {
          S.sea.rod = true;
          S.sea.quest = 1;
          S.sea.questBase = S.sea.caught;
          this.giveItems([['rod', 1], ['fishlog', 1]]);
          this.selectItem('rod');
          this.game.ui.toast(t('isl.t.quest'));
        },
      };
    }
    const tour = this.tour.offer(n, now());
    if (tour) return tour;
    if (S.sea.quest === 1 && S.sea.caught - (S.sea.questBase || 0) >= 3) {
      return {
        lines: [L('fishDone1', null, () => this.celebrate(n)), L('fishDone2'), L('fishDone3')],
        after: () => {
          S.sea.quest = 2;
          S.sea.suit = true;
          this.addPts('grumbleton', 10);
          this.grant({ coins: 50 });
          this.game.ui.toast(t('isl.t.got', { item: t('isl.i.suit') }), 2200);
        },
      };
    }
    return null;
  }

  startDive() {
    if (this.launching) return;
    this.launching = true;
    this.save.last = { place: null, at: now() };
    this.dirty = true;
    this.flush();
    this.game.transition(() => new DiveScene(this.game));
  }

  /** The fish log book opens the journal at its Fish log tab (journal.js). */
  openLog() {
    this.log = { i: this.log?.i || 0, t: 0 };
    this.journal.open('fish');
  }

  renderLog() {
    const L = this.save.sea.log;
    const ids = LOG_IDS;
    const n = ids.filter((id) => L[id]).length;
    const cells = ids.map((id, i) => {
      const got = !!L[id];
      const img = got ? `<img src="${this.picture(id)}" alt="">` : `<img src="${this.picture(id)}" alt="" style="filter:brightness(0) opacity(.35)">`;
      const f = FISH[id];
      const marks = `${f?.seasons ? f.seasons.map((sn) => SEASON_ICON[sn]).join('') : ''}${nightOnly(id) ? '🌙' : ''}`;
      const sea = marks ? `<i style="position:absolute;right:4px;top:2px;font-style:normal">${marks}</i>` : '';
      return `<div class="isl-logcell ${i === this.log.i ? 'on' : ''}" style="position:relative">${sea}${img}<span>${esc(got ? cap(t(`isl.i.${id}`)) : t('isl.log.unknown'))}</span></div>`;
    }).join('');
    const id = ids[this.log.i], f = FISH[id], got = !!L[id];
    let info;
    if (f) {
      const when = f.hours[0] === 0 && f.hours[1] === 24 ? t('isl.when.any') : t('isl.when.hours', { a: f.hours[0], b: f.hours[1] });
      const seasons = f.seasons ? ` · ${f.seasons.map((sn) => SEASON_ICON[sn]).join('')} ${esc(t('isl.log.seasons', { list: f.seasons.map((sn) => t(`isl.seasonIn.${sn}`)).join(t('isl.or')) }))}` : '';
      info = `${got ? esc(cap(t(`isl.i.${id}`))) : esc(t('isl.log.unknown'))} · ${esc(t(`isl.where.${f.pond ? 'riverPond' : f.where}`))} · ${esc(when)}${nightOnly(id) ? ' 🌙' : ''}${seasons}${got ? ` · ${esc(t('isl.log.caughtN', { n: L[id] }))}` : ''}${got && this.save.sea.size?.[id] ? ` · ${esc(t('fm.best', { n: this.save.sea.size[id] }))}` : ''}${f.rare === 2 ? ' · ★' : ''}`;
    } else {
      // a night-only dive find (sea.js NIGHT_FINDS)
      info = `${got ? esc(cap(t(`isl.i.${id}`))) : esc(t('isl.log.unknown'))} · ${esc(t('isl.where.reef'))} · 🌙 ${esc(t('isl.log.nightOnly'))}${got ? ` · ${esc(t('isl.log.caughtN', { n: L[id] }))}` : ''}`;
    }
    this.hud.setPanel(`<h2>${esc(t('isl.log.title'))} <small style="font-size:.5em;opacity:.7">${esc(t('isl.log.count', { n, m: ids.length }))}</small></h2>
      <div class="isl-loggrid">${cells}</div><div class="isl-foot" style="font-size:clamp(14px,1.4vw,20px);opacity:1">${info}</div>`);
  }

  /** In the journal: the stick looks through the fish log. */
  logStep(inp) {
    const step = inp.stepX + -inp.stepY * 8;
    if (step) { this.log.i = (this.log.i + step + LOG_IDS.length) % LOG_IDS.length; this.game.audio.play('select'); this.renderLog(); }
  }

  // ---------- the menu ([MENU]: Esc or Q on a keyboard, Start on a gamepad) ----------
  // Keep playing, the other ways to play (play together on the shared island, another player) and the
  // settings a gamepad has no key for (read-aloud, characters, language, help). [OK] or [B] picks
  // (A or X on a gamepad, E or Space on a keyboard), [C] or Start closes it: a gamepad's B never picks.

  openMode(index = 0) {
    if (this.helpEl) this.toggleHelp();
    this.mode = 'menu';
    this.modeIndex = index;
    this.modeT = 0;
    this.modeEl = this.game.ui.panel('', 'panel pause isl-menu');
    this.renderMode();
    this.game.audio.play('select');
  }

  menuLabel(k) {
    if (k === 'voice') return `${t('isl.mn.voice')}: ${t(!voiceOn() ? 'isl.mn.off' : hasVoice() ? 'isl.mn.on' : 'isl.mn.noVoice')}`;
    if (k === 'chars') return `${t('pause.chars')}: ${t(babbleMode() ? 'pause.charsBabble' : 'pause.charsVoices')}`;
    if (k === 'lang') return `${t('isl.mn.lang')}: ${t('isl.mn.langName')}`;
    if (k === 'assist') return t('assist.title');
    if (k === 'sound') return `${t('isl.mn.sound')}: ${t(this.game.audio.muted ? 'isl.mn.off' : 'isl.mn.on')}`;
    if (k === 'music' || k === 'amb') return `${t(`isl.mn.${k}`)}: ${t(this.soundPrefs[k] ? 'isl.mn.on' : 'isl.mn.off')}`;
    return t(`isl.mn.${k}`);
  }

  /** The menu's items now ("Skip the farming steps" at the end while they run). */
  menuItems() {
    return this.farmStepsOn ? [...MENU, 'skiptut'] : MENU;
  }

  renderMode() {
    if (!this.modeEl) return;
    const items = this.menuItems().map((k, i) => `<div class="pause-item ${i === this.modeIndex ? 'on' : ''}">${esc(this.menuLabel(k))}</div>`).join('');
    const tm = this.todayBoard?.tomorrowLine();
    this.modeEl.innerHTML = `<div class="results-title">${esc(t('isl.mn.title'))}</div>${tm ? `<div class="isl-tomorrow" style="text-align:center;opacity:.85;margin:-4px 0 8px">🌙 ${esc(t('td.tomorrow', { text: tm }))}</div>` : ''}
      <div class="pause-list">${items}</div><div class="results-footer">${esc(tFor(this.player?.p, 'isl.mn.hint'))}</div>`;
  }

  updateMode(inp, dt) {
    if (this.profilePicker) { this.profilePicker.update(dt); return; }
    this.modeT += dt;
    const menu = this.menuItems();
    const n = menu.length;
    if (inp.stepY) { this.modeIndex = (this.modeIndex - inp.stepY + n) % n; this.game.audio.play('select'); this.renderMode(); }
    if (this.modeT < 0.25) return;
    const k = menu[this.modeIndex];
    const start = !!(this.playerDevice?.btnPressed?.start || this.playerDevice?.btnPressed?.view);
    if (inp.cPressed || start) { this.closeMode(); return; }
    // settings switch with left/right too, and the menu stays open
    const setting = k === 'voice' || k === 'chars' || k === 'sound' || k === 'music' || k === 'amb' || k === 'lang';
    if (setting && inp.stepX) { this.menuSetting(k); return; }
    if (!(inp.aPressed || inp.bPressed)) return;
    if (setting) { this.menuSetting(k); return; }
    if (k === 'resume') { this.closeMode(); return; }
    if (k === 'deco') { this.closeMode(); this.builder.startDecorate(); return; } // decorate right here (yard or cottage: build.js)
    if (k === 'help') { this.closeMode(); this.toggleHelp(); return; }
    if (k === 'skiptut') { this.closeMode(); this.skipFarmSteps(false); this.game.ui.toast(t('tut.skipped'), 2600); return; }
    if (k === 'assist') { this.closeMode(); this.mode = 'menu'; this.game.openAssist(() => { this.mode = 'walk'; this.openMode(MENU.indexOf('assist')); }); return; }
    this.modeEl.remove();
    this.modeEl = null;
    this.game.audio.play('join');
    this.flush();
    if (k === 'island') { this.launching = true; this.game.goTogether(); return; } // play together (as the ferry)
    if (k === 'solo') {
      setPadLayout('default'); // the profile picker is a shared menu: A picks, B goes back, X voice
      this.profilePicker = new ProfilePicker(this, {
        onDone: (profile, deviceId) => { this.profilePicker = null; this.launching = true; this.game.enterSolo(profile, deviceId); },
        onCancel: () => { this.profilePicker = null; setPadLayout('island'); this.openMode(MENU.indexOf('solo')); },
      });
    }
  }

  menuSetting(k) {
    if (k === 'voice') this.game.toggleVoice();
    else if (k === 'chars') this.game.toggleBabble();
    else if (k === 'sound') this.game.audio.toggleMute();
    else if (k === 'music' || k === 'amb') { this.soundPrefs[k] = !this.soundPrefs[k]; this.markDirty(); this.updateSound(0, false); }
    else this.game.toggleLanguage();
    this.renderMode();
  }

  closeMode() {
    this.modeEl?.remove();
    this.modeEl = null;
    this.mode = 'walk';
  }

  toggleHelp() {
    if (this.helpEl) { this.helpEl.remove(); this.helpEl = null; return; }
    const P = this.player?.p;
    this.helpEl = this.game.ui.panel(`<div class="help-panel"><h2>${esc(t('isl.help.title'))}</h2>
      <ul>${[1, 2, 3, 4, 5, 6].map((i) => `<li>${esc(tFor(P, `isl.help.${i}`, { bag: this.bagKey() }))}</li>`).join('')}</ul></div>`);
  }

  onLanguage() {
    if (this.helpEl) { this.toggleHelp(); this.toggleHelp(); }
    if (this.modeEl) this.renderMode();
    if (this.mode === 'shop') this.renderShop();
    if (this.mode === 'cook') this.cafe.renderCook();
    if (this.mode === 'journal') this.journal.show();
    if (this.mode === 'crabs') this.crabs.renderPicker();
    if (this.mode === 'dialog' && this.dlg) this.showLine();
    this.lightTop?.onLanguage();
  }

  // ---------- frame ----------

  movePlayer(inp, dt) {
    const P = this.player;
    let mx = inp.x, mz = -inp.y;
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const st = this.walkState;
    this.groundCheck(P, st);
    // behaviour modes (modes.js): Sporty runs faster and keeps sliding a moment after a turn, Sneaky tiptoes slowly
    const fxm = this.odd?.modes.fx() || { speed: 1, steer: 0 };
    const wx = len > 0.15 ? mx * SPEED * fxm.speed : 0, wz = len > 0.15 ? mz * SPEED * fxm.speed : 0;
    if (fxm.steer) { const k = Math.min(1, dt * fxm.steer); P.vx = (P.vx || 0) + (wx - (P.vx || 0)) * k; P.vz = (P.vz || 0) + (wz - (P.vz || 0)) * k; } else { P.vx = wx; P.vz = wz; }
    if (Math.hypot(P.vx, P.vz) > 0.05) {
      const dx = P.vx * dt, dz = P.vz * dt;
      if (this.canMove(P, P.x + dx, P.z, st)) P.x += dx; else P.vx = 0;
      if (this.canMove(P, P.x, P.z + dz, st)) P.z += dz; else P.vz = 0;
    }
    if (len > 0.15) {
      P.fx = mx / Math.max(len, 1e-3);
      P.fz = mz / Math.max(len, 1e-3);
      P.ch.face(mx, mz);
    }
    // never get stuck (e.g. after an unlock changes the map): nudge toward home
    if (!this.indoors && !P.air && this.map.overlap(P.x, P.z, PR * 0.5, st, P.fy) > 0) this.unstick(P, st);
    // and the safety net: pushing the stick for a while without moving an inch while inside something
    // (a gap between props that is narrower than the bean): out to the nearest free spot
    const pushed = len > 0.5 && !P.air && !this.indoors && Math.hypot(P.x - (P.lx ?? P.x), P.z - (P.lz ?? P.z)) < 0.002;
    P.stuckT = pushed && (this.map.overlap(P.x, P.z, PR, st, P.fy) > 0 || ((P.stuckT || 0) > 0.3 ? this.boxedIn(P, st) : true)) ? (P.stuckT || 0) + dt : 0;
    if (P.stuckT > 0.6) { P.stuckT = 0; this.unstick(P, st); this.puffs.burst(new THREE.Vector3(P.x, P.fy + 0.4, P.z), 0xffffff, { count: 6, speed: 2, size: 0.25, life: 0.4 }); }
    if (this.indoors) this.builder.clampInside(P);
    // a cliff face has no foothold: you slide down it (so the cliffs cannot be hopped or crept up)
    const sd = P.air ? null : this.slideDir(P, st);
    P.slid = false;
    if (sd) {
      const nx = P.x + sd.x * SLIDE_V * dt, nz = P.z + sd.z * SLIDE_V * dt;
      if (this.canMove(P, nx, nz, st)) { P.x = nx; P.z = nz; P.slid = true; }
    }
    this.updateVertical(P, dt, st);
    P.lx = P.x; P.lz = P.z;
    P.moving = Math.min(1, len);
  }

  /**
   * Can the bean step to (x, z)? Not into things (but always out of them), not up a bank higher than a
   * step, and never into water on foot (jumping over water is fine: landing in it puts you back).
   */
  canMove(P, x, z, st) {
    const map = this.map;
    const d = map.overlap(x, z, PR, st, P.fy);
    if (d > 0) {
      // into things: never. Already a little inside something (landed in a narrow gap, pushed by a visitor):
      // any move that does not go deeper is fine, so you can always slide out along it. (Inside a terrain
      // wall, 9, only a move out of it.)
      const d0 = map.overlap(P.x, P.z, PR, st, P.fy);
      if (d0 <= 0 || (d0 >= 9 ? d >= 9 : d > d0 + 1e-4)) return false;
    }
    if (!P.air && map.supportAt(x, z, P.fy, st).water) return false;
    // on foot, no climbing up steep banks and cliff faces (whatever the frame rate): jump instead
    if (!P.air && !map.deckAt(x, z, st.bridge) && heightAt(x, z) - P.fy > Math.max(0.06, 1.1 * Math.hypot(x - P.x, z - P.z))) return false;
    // and in the air, never onto a cliff face higher than your feet (you would land on it a little higher each
    // time and hop up it): you fall down along it. (On foot the slide down it beats any creeping up.)
    if (P.air) {
      const h = heightAt(x, z);
      if (h > P.fy && h > heightAt(P.x, P.z) && !map.deckAt(x, z, st.bridge) && slopeAt(x, z) > SLIDE) return false;
    }
    return true;
  }

  /** After a jump to another place (a door, a boat, a scene) or a ride that moved us: stand on the ground there. */
  groundCheck(P, st) {
    const moved = P.lx === undefined || Math.hypot(P.x - P.lx, P.z - P.lz) > 2.5;
    if (!moved && P.fy !== undefined && (P.air || Math.abs(P.y - P.sy) < 0.01)) return;
    const base = this.map.floorAt(P.x, P.z, st.bridge);
    const s = this.map.supportAt(P.x, P.z, moved ? base : Math.max(base, P.y ?? base), st);
    P.fy = s.water ? SEA_Y : s.y;
    P.air = false; P.vy = 0; P.coyote = 0; P.buffer = 0;
    P.standY = P.fy; P.y = P.fy; P.jy = 0; P.sy = P.y;
    P.safe = { x: P.x, z: P.z, fy: P.fy };
    P.takeoff = null;
    if (s.water && !this.indoors) this.unstick(P, st); // (never left standing in the water)
    P.lx = P.x; P.lz = P.z;
  }

  /**
   * Standing on ground too steep to stand on (a cliff face; not on a deck or a top): the way down it, or null
   * (also when that way is blocked, by the water's edge say: then you just stand there).
   */
  slideDir(P, st) {
    if (this.indoors || P.on || this.map.deckAt(P.x, P.z, st.bridge) || P.fy - heightAt(P.x, P.z) > 0.05) return null;
    if (slopeAt(P.x, P.z) <= SLIDE) return null;
    const e = 0.12;
    let gx = heightAt(P.x - e, P.z) - heightAt(P.x + e, P.z), gz = heightAt(P.x, P.z - e) - heightAt(P.x, P.z + e);
    const L = Math.hypot(gx, gz) || 1;
    gx /= L; gz /= L;
    return this.canMove(P, P.x + gx * 0.1, P.z + gz * 0.1, st) ? { x: gx, z: gz } : null;
  }

  /** Wedged in a spot smaller than a step (between a fence end and a post, say): no way to walk at all. */
  boxedIn(P, st) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      if (this.canMove(P, P.x + Math.cos(a) * 0.15, P.z + Math.sin(a) * 0.15, st)) return false;
    }
    return true;
  }

  /** Step out of anything we ended up inside (an unlock or a teleport): the nearest free spot. */
  unstick(P, st) {
    // (first no higher than a hop up: never popped up a cliff onto the top)
    for (const up of [1.2, Infinity]) {
      for (let r = 0.3; r < 6; r += 0.3) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
          const floor = this.map.floorAt(x, z, st.bridge), feet = Math.max(P.fy ?? -9, floor);
          if (P.fy !== undefined && floor > P.fy + up) continue;
          if (this.map.walkable(x, z, PR, st, feet) && !this.map.supportAt(x, z, feet, st).water) { P.x = x; P.z = z; P.lx = x; P.lz = z; return; }
        }
      }
    }
  }

  updatePlayerLook(dt) {
    const P = this.player;
    if (!P) return;
    const held = this.held;
    const tool = held && TOOLS.includes(held.id) ? held.id : null; // the Zip-Zap in the bean's hand
    if (tool !== P.toolId) {
      if (P.toolMesh) P.hand.remove(P.toolMesh);
      P.toolMesh = tool ? makeZipZap() : null;
      if (P.toolMesh) { P.toolMesh.scale.setScalar(ZZ_SCALE); P.hand.add(P.toolMesh); }
      P.toolId = tool;
    }
    this.swing = Math.max(0, this.swing - dt * 3.5);
    P.hand.rotation.x = this.swing > 0 ? -Math.sin(this.swing * Math.PI) * 1.6 + 0.3 : 0.3;
    this.updateJump(dt);
    P.ch.group.position.set(P.x, P.y + (P.jy || 0), P.z);
    P.ch.update(dt, { moving: this.mode === 'walk' ? P.moving : 0, grounded: !P.air, vy: P.vy || 0 });
  }

  snapCamera() {
    const P = this.player || { x: HOME.x, y: 0, z: HOME.z + 4 };
    this.camTarget.set(P.x, P.y || 0, P.z);
    this.camPos.set(P.x, (P.y || 0) + CAM_UP, P.z + CAM_BACK);
    this.updateCamera(0);
  }

  updateCamera(dt) {
    const P = this.player;
    // a view of its own (the boat trip, the lighthouse top, the telescope): { pos, look, fov? }
    const v = this.camView;
    if (v) {
      this.camera.position.copy(v.pos);
      this.camera.lookAt(v.look);
      const fov = v.fov || 45;
      if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      const sun = this.lights.sun;
      sun.position.copy(v.look).add((this.sunDir || new THREE.Vector3(-0.5, 1, 0.6)).clone().normalize().multiplyScalar(40));
      sun.target.position.copy(v.look);
      return;
    }
    if (this.camera.fov !== 45) { this.camera.fov = 45; this.camera.updateProjectionMatrix(); }
    if (P) {
      const k = dt ? Math.min(1, dt * 4) : 1;
      const ox = this.camOffset?.x || 0, oz = this.camOffset?.z || 0; // photo mode slides the view (same distance)
      // inside the Game Hall or the Guest House (on the floor, not up on the roof): ease to the low, close view
      const room = this.mode === 'walk' && (P.fy ?? P.y) - heightAt(P.x, P.z) < 1.2 ? ROOMS.find((R) => Math.abs(P.x - R.x) < R.hw && P.z > R.z0 && P.z < R.z1) : null;
      if (room) this.room = room.id; // (kept while the view eases out again)
      const want = room ? 1 : 0, was = this.hallCam || 0;
      this.hallCam = dt ? was + (want - was) * Math.min(1, dt * 3) : want;
      // in there the cabinet's name tag floats where toasts show: toasts go up under the clock instead (hud.js)
      this.game.ui.toastEl?.classList.toggle('isl-toasts-high', this.hallCam > 0.5);
      // serving at the café: down to the counter, so the guests, the food and the gull are easy to follow
      const cw = this.mode === 'service' ? 1 : 0, c = this.cafeCam = dt ? (this.cafeCam || 0) + (cw - (this.cafeCam || 0)) * Math.min(1, dt * 3) : cw;
      const h = this.hallCam, up0 = CAM_UP + (HALL_UP - CAM_UP) * h, back0 = CAM_BACK + (HALL_BACK - CAM_BACK) * h;
      // on the sled: closer, and a little ahead of it
      const dw = this.mode === 'sled' ? 1 : 0, sl = this.sledCam = dt ? (this.sledCam || 0) + (dw - (this.sledCam || 0)) * Math.min(1, dt * 2.5) : dw;
      const up1 = up0 + (4.6 - up0) * c, back1 = back0 + (6.4 - back0) * c, up = up1 + (12.2 - up1) * sl, back = back1 + (4.6 - back1) * sl;
      for (const R of ROOMS) {
        const roof = this.map[R.id]?.userData.roof, on = h < 0.5 || this.room !== R.id;
        if (roof && roof[0].visible !== on) for (const r of roof) r.visible = on;
      }
      this.camTarget.lerp(new THREE.Vector3(P.x + ox + 2.6 * sl, (dw ? P.fy : P.y) + 0.5 * c, P.z + oz - 1.2 * c), k);
      this.camPos.lerp(new THREE.Vector3(P.x + ox + 2.6 * sl, (dw ? P.fy : P.y) + up, P.z + oz + back), k);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget.x, this.camTarget.y + 0.6 + HALL_LOOK * (this.hallCam || 0), this.camTarget.z);
    const sun = this.lights.sun;
    const d = this.sunDir || new THREE.Vector3(-0.5, 1, 0.6);
    sun.position.copy(this.camTarget).add(d.clone().normalize().multiplyScalar(40));
    sun.target.position.copy(this.camTarget);
  }

  updateLabels() {
    const W = this.mode === 'walk' ? this.player : null; // no tags over panels (the bag is a panel now)
    // up on a roof or a ledge: no game signs (the doors are down below)
    const P = W && W.fy > this.map.floorAt(W.x, W.z, this.save.unlocks.bridge) + 1.0 ? null : W;
    const S = this.save;
    const cam = this.camera;
    // cabinets and the Guest House's doors: only the nearest one gets a label, else the building's own name
    let cab = null, cd = 3.2;
    for (const tg of this.placeTags) if (tg.pl.cabinet !== undefined && P && P.z > tg.pl.z) { // (not through the back wall)
      const d = Math.hypot(P.x - tg.pl.door.x, P.z - tg.pl.door.z); if (d < cd) { cd = d; cab = tg; } }
    for (const { R, el, pos } of this.roomTags) {
      if (!P || cab?.pl.room === R.id || Math.hypot(P.x - R.x, P.z - R.z) >= 12) { el.style.display = 'none'; continue; }
      const html = esc(t(R.name));
      if (el.innerHTML !== html) el.innerHTML = html;
      this.game.ui.place(el, pos, cam);
    }
    const signRects = []; // place signs on screen, so the "!" marker can keep off them
    for (const tg of this.placeTags) {
      const pl = tg.pl;
      const vis = P && (pl.id !== 'burrow' || S.unlocks.burrow) && Math.hypot(P.x - pl.door.x, P.z - pl.door.z) < 11 && (pl.cabinet === undefined || tg === cab);
      if (!vis) { tg.el.style.display = 'none'; continue; }
      const sub = this.placeOpen(pl) ? this.placeInfo(pl) : t(`isl.locked.${pl.lock}`);
      const html = `${esc(t(`game.${pl.key}`))}${sub ? `<small>${esc(sub)}</small>` : ''}`;
      if (tg.el.innerHTML !== html) { tg.el.innerHTML = html; tg.size = null; }
      this.game.ui.place(tg.el, tg.pos, cam);
      if (tg.el.style.display === 'none') continue;
      if (!tg.size) tg.size = [tg.el.offsetWidth, tg.el.offsetHeight]; // measured once per text change
      const at = screenAt(tg.pos, cam);
      signRects.push({ l: at.x - tg.size[0] / 2, r: at.x + tg.size[0] / 2, t: at.y - tg.size[1], b: at.y });
    }
    let markShown = false;
    for (const n of this.npcs) {
      const d = P ? Math.hypot(P.x - n.x, P.z - n.z) : 99;
      const h = (n.model.group.scale.y || 1) * (n.id === 'grumbleton' ? 1.8 : 1.55);
      n.tagPos.set(n.x, n.y + h + 0.55, n.z);
      const seen = n.model.group.visible;
      if (d < 8 && seen) {
        // just the name: hearts live in the Friends book (friends.js)
        const html = esc(t(`isl.npc.${n.id}`));
        if (n.tag.innerHTML !== html) n.tag.innerHTML = html;
        this.game.ui.place(n.tag, n.tagPos, cam);
      } else n.tag.style.display = 'none';
      // asleep at home: the zzz floats over the roof; asleep outside (on the way home): over the head
      const home = n.inside && this.homes.home(n.id);
      if (n.sleep && home && P && Math.hypot(P.x - home.zzz.x, P.z - home.zzz.z) < 18) this.game.ui.place(n.zzz, home.zzz, cam);
      else if (n.sleep && !n.inside && seen && d < 14) this.game.ui.place(n.zzz, n.tagPos.clone().add(new THREE.Vector3(0.6, 0.4, 0)), cam);
      else n.zzz.style.display = 'none';
      if (!markShown && seen && !n.sleep && !n.inside && d < 16 && this.hasNews(n.id) && !n.talking) {
        markShown = true;
        this.markEl.textContent = '!';
        const mpos = n.tagPos.clone().add(new THREE.Vector3(0, 0.9, 0));
        this.game.ui.place(this.markEl, mpos, cam);
        if (this.markEl.style.display !== 'none') this.keepMarkOffSigns(screenAt(mpos, cam), signRects);
      }
    }
    if (!markShown) this.markEl.style.display = 'none';
    this.museum.updateLabel(P);
  }

  /**
   * The "!" over a neighbor must not cover a place sign (e.g. Keeper Bram by the Lighthouse Caves
   * sign): if it would, nudge it just beside or above that sign, whichever is the shortest move.
   */
  keepMarkOffSigns(at, rects) {
    const el = this.markEl;
    if (!this.markSize) this.markSize = [el.offsetWidth || 20, el.offsetHeight || 36];
    const [w, h] = this.markSize;
    const gap = 6;
    let x = at.x, y = at.y;
    for (let pass = 0; pass < 2; pass++) {
      const hit = rects.find((r) => x + w / 2 > r.l - gap && x - w / 2 < r.r + gap && y > r.t - gap && y - h < r.b + gap);
      if (!hit) break;
      const opts = [[hit.l - gap - w / 2, y], [hit.r + gap + w / 2, y], [x, hit.t - gap]];
      [x, y] = opts.reduce((a, b) => (Math.hypot(b[0] - at.x, b[1] - at.y) < Math.hypot(a[0] - at.x, a[1] - at.y) ? b : a));
    }
    if (x !== at.x || y !== at.y) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    this.markAt = { x, y, moved: x !== at.x || y !== at.y };
  }

  updateHud(ia) {
    const S = this.save;
    const h = this.hour ?? hourOf();
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    const sea = this.seasons;
    // Shell Isle is warm all year: no season or weather label there
    const isle = this.isle2.here();
    const weather = isle ? '' : sea.festival ? t(`isl.fest.${sea.festival}`) : sea.rainy ? (sea.season === 'winter' ? `❄ ${t('isl.weather.snow')}` : `☂ ${t('isl.weather.rain')}`) : '';
    const season = isle ? '' : `${SEASON_ICON[sea.season]} ${t(`isl.season.${sea.season}`)}`;
    this.hud.setTop({ time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, night: this.night > 0.5, coins: S.coins, phase: [this.phaseName(h), season, weather].filter(Boolean).join(' · '), mode: this.odd?.modes.badge(), modeKey: tFor(this.player?.p, 'md.key') });
    this.hud.setTasks(this.mode === 'walk' ? this.tasks() : []);
    // the hotbar: nine slots (the bag panel shows its own copy)
    const slots = Array.from({ length: HOTBAR }, (_, i) => { const it = S.inv.find((x) => x.slot === i); return it ? { ...it, kind: ITEMS[it.id]?.kind, name: cap(itemName(it.id)) } : null; });
    if (this.mode !== 'service' && this.mode !== 'deco') this.hud.setSlots(slots, S.sel);
    const hide = this.mode === 'bag' || this.hud.cinemaOn ? 'hidden' : ''; // (cut-scenes hide it too)
    this.hud.hotbar.style.visibility = hide;
    this.hud.selname.style.visibility = hide;
    // things that went to the cottage chest because the bag was full
    if (S.madeRoom && this.mode === 'walk') { this.game.ui.toast(t('zb.t.madeRoom', { item: itemName(S.madeRoom) }), 3200); S.madeRoom = null; }
    if (S.toChest && this.mode === 'walk') {
      const one = S.toChest === 1 && S.toChestId;
      const txt = one ? t('zb.t.toChest1', { item: itemName(S.toChestId) }) : t('zb.t.toChest');
      S.toChest = 0;
      S.toChestId = null;
      this.game.ui.toast(txt, 3200);
    }
    this.hud.setKeys(tFor(this.player?.p, this.mode === 'service' ? 'isl.serve.keys' : this.onPad ? 'isl.keysPad' : 'isl.keys', { bag: this.bagKey() }));
    let prompt = '';
    if (this.mode === 'walk' && ia) prompt = ia.use?.text || '';
    if (!['fish', 'deco', 'sled', 'sail', 'paint', 'glimpse'].includes(this.mode)) this.hud.setPrompt(prompt);
    const mb = this.map.mailbox.userData;
    mb.flag.rotation.z = S.mail.length ? 0 : -Math.PI / 2;
    mb.letter.visible = S.mail.length > 0 && this.mode !== 'letter';
    if (mb.letter.visible) { mb.letter.position.y = 2.1 + Math.sin(this.time * 3) * 0.12; mb.letter.rotation.y += 0.02; }
  }

  update(dt) {
    this.handleJoins();
    let escKey = this.game.input.escPressed && !this.profilePicker && !this.launching;
    if (escKey && this.helpEl) { this.toggleHelp(); escKey = false; } // (the help card first)
    this.toasts.update(dt, this.panelOpen);
    this.secT -= dt;
    if (this.secT <= 0) { this.secT = 1; this.secondTick(); }
    this.saveT -= dt;
    if (this.saveT <= 0) { this.saveT = 2; this.flush(); }

    const P = this.player;
    let inp = P ? this.input(P.p) : null;
    if (escKey && inp && (this.mode === 'menu' || ESC_BACK.has(this.mode))) inp = { ...inp, cPressed: true }; // one step back
    let ia = null;
    // the help card on a gamepad (opened from the menu): A, B or Start puts it away
    const dev = this.playerDevice;
    const helpOff = !!this.helpEl && dev?.type === 'gamepad' && (dev.okPressed || dev.backPressed || dev.btnPressed.start);
    if (helpOff) this.toggleHelp();
    // the emote wheel ([EMOTE]: Y or G) while you walk: its picks never reach the island (core/emotes.js)
    const emo = !!inp && !this.launching && !helpOff && this.emotes.handle(P.p, dev, P.ch, { keys: true, can: this.mode === 'walk' && !this.helpEl && !this.camView && !this.hud.cinemaOn });
    if (inp && !this.launching && !helpOff) {
      // hotbar keys work any time you walk
      for (let k = 1; k <= 9; k++) if (!emo && this.game.input.pressed.has(`Digit${k}`) && this.mode === 'walk') { this.save.sel = k - 1; this.game.audio.play('select'); }
      // the journal's tabs only on its own pages
      if (this.mode !== 'journal' && this.hud.panelPrefix) this.hud.panelPrefix = this.hud.panelSuffix = '';
      if (this.mode !== 'journal' || this.journal.tab !== 'map') this.hud.panel.classList.remove('isl-map-wide');
      // Panels and mini-modes keep their own code: "do it" arrives as their [A] and "close/back" as
      // their [B], so here the island's [B] (use: E / X) becomes their do-it and [C] (Q / B) their back
      // (see README). On a gamepad A picks too, so A picks and B goes back everywhere.
      const pad = this.onPad;
      const panel = { ...inp, aPressed: inp.bPressed || (pad && inp.aPressed), a: inp.b || (pad && inp.a), bPressed: inp.cPressed, b: inp.c };
      switch (this.mode) {
        case 'dialog': this.updateDialog(inp, dt); break;
        case 'bag': this.bagUi.update(inp, dt); break;
        case 'zzbench': this.zipzap.updateBench(panel, dt); break;
        case 'shop': this.updateShop(inp, dt); break;
        case 'letter': this.updateLetter(inp, dt); break;
        case 'menu': this.updateMode(inp, dt); break;
        case 'fish': this.fishing.update(panel, dt); if (!this.fishing.active) this.mode = 'walk'; break;
        case 'cook': this.cafe.updateCook(panel, dt); break;
        case 'service': this.cafe.updateService(panel, dt); break;
        case 'bench': this.builder.updateBench(panel, dt); break;
        case 'shelf': this.shelf.update(panel, dt); break; // the trophy shelf's close-up (shelf.js)
        case 'deco': this.builder.updateDecorate({ ...inp, aPressed: inp.bPressed, a: inp.b, bPressed: inp.aPressed, b: inp.a }, dt); break; // [B] places, [A] turns
        case 'sled': this.seasons.sled.update(inp, dt); break;
        case 'museum': this.museum.update(panel, dt); break;
        case 'sail': this.isle2.updateSail(inp, dt); break;
        case 'photo': this.photo.update(panel, dt); break;
        case 'album': this.photo.updateAlbum(inp, dt); break;
        case 'tourEnd': this.tour.updateEnd(inp, dt); break;
        case 'board': this.cafe.updateMenu(panel, dt); break;
        case 'top': case 'scope': this.lightTop.update(panel, dt); break;
        case 'festival': break; // the Lamp Festival plays by itself
        case 'knock': break; // knock knock... (homes.js)
        case 'journal': this.journal.update(inp, dt); break; // Friends, Tasks, Calendar, Fish log, Museum
        case 'crabs': this.crabs.updatePicker(panel, dt); break;
        case 'hopgo': this.hops.updateCount(dt); break; // 3, 2, 1 before a hop trail
        case 'today': this.todayBoard.updateBoard(panel); break; // the Today board (today.js)
        case 'mystery': this.events.updatePanel(panel, dt); break; // the torn page and the old lock (events.js)
        case 'map': break; // the treasure map from a bottle (surprise.js closes it)
        case 'game': this.games.updateMode(inp, dt); break; // a mini-game with its own controls (games.js)
        case 'puzzle': this.puzzles.update(dt); break; // a puzzle lock, played over the island (puzzles.js)
        case 'school': this.school.update(panel, dt); break; // the school house's game picker (school.js)
        case 'post': this.post.update(panel, dt); break; // writing and reading letters (post.js)
        case 'pier': this.ferry.updateBoard(inp, dt); break; // the Party Pier's badge board (ferry.js)
        case 'spell': case 'teleport': case 'tea': case 'watch': case 'oddgame': case 'glimpse': case 'paint': this.odd.updateMode(this.mode, inp, panel, dt); break; // the odd-adventure round's own modes (odd.js)
        default: {
          this.movePlayer(emo ? NO_INPUT : inp, dt);
          ia = this.interactions();
          ia.use = this.useAction(ia);
          this.farm.showHighlight(ia.tile, ia.hl ?? 0xffffff);
          if (emo) break; // the wheel is open: the D-pad, the keys and the buttons pick an emote
          const keys = this.game.input.pressed;
          const pb = this.playerDevice?.btnPressed || {}; // a gamepad's D-pad and Start (input.js)
          // the menu: Esc, Q, or Start (a gamepad's B is back: it does nothing out here)
          if (escKey || (!pad && inp.cPressed) || pb.start) { this.openMode(0); break; }
          // the map: M, or View (Create / −) on a gamepad
          if (keys.has('KeyM') || pb.view) { this.journal.open('map'); break; }
          if (keys.has('KeyF') || pb.down) { this.journal.open(); break; }
          if (keys.has('Tab') || pb.up) { this.openBag(); break; }
          // [MODE] (R, or RB on a gamepad): the next behaviour mode you know (modes.js)
          if (keys.has('KeyR') || pb.rb) this.odd.modes.cycle();
          // D-pad left/right: the hotbar slot (what you hold)
          if (pb.left || pb.right) { this.save.sel = ((this.save.sel ?? 0) + (pb.right ? 1 : -1) + HOTBAR) % HOTBAR; this.game.audio.play('select'); }
          if (inp.aPressed) this.jump();
          this.useButton(inp, dt, ia.use);
        }
      }
      if (this.mode !== 'walk') this.farm.showHighlight(null);
    }
    this.updateNpcs(dt);
    this.homes.update(dt);
    this.ranch.update(dt);
    this.seasons.update(dt);
    this.isle2.update(dt, this.time);
    this.crabs.update(dt);
    this.hops.update(dt);
    this.puzzles.animate(dt);
    this.surprise.update(dt);
    this.todayBoard.update(dt);
    this.village.update(dt);
    this.events.update(dt);
    this.robot.update(dt);
    this.odd.update(dt);
    this.games.update(dt);
    this.play.update(dt);
    this.festGame.update(dt);
    this.zipzap.update(dt, ia);
    this.bagUi.tick();
    this.tour.update(dt);
    this.story.update(dt);
    this.ferry.update(dt);
    this.school.update3d(dt);
    this.updatePlayerLook(dt);
    if (this.mode !== 'walk' && this.emotes.anyOpen()) this.emotes.closeAll(); // (a scene or a panel took over)
    this.emotes.update(dt); // after the beans' own update: the emote moves add to their pose
    this.farm.animate(dt, this.time);
    this.life.update(dt, this.night || 0, P || { x: 0, z: 0 });
    for (const f of Object.values(this.finds)) if (f.g.visible) { f.g.userData.glint.rotation.y += dt * 3; f.g.userData.glint.scale.y = 0.6 + Math.sin(this.time * 5) * 0.4; }
    this.updateCamera(dt);
    this.atlas.updateCompass(dt); // the arrow to the place picked on the map
    this.updateSound(dt);
    // tall things between the camera and the bean turn see-through around it (seethrough.js)
    if (!this.seeThrough) this.seeThrough = new SeeThrough(this.scene, this.game.renderer);
    if (P) this.seeThrough.update(dt, this.camera, _bean.set(P.x, P.y + (P.jy || 0) + 0.6, P.z), P.y + (P.jy || 0), !this.camView);
    this.updateLabels();
    this.updateHud(ia);
    this.look?.update(dt);
  }

  idle(dt) {
    this.toasts.update(dt, this.panelOpen);
    this.updateNpcs(dt);
    this.updatePlayerLook(dt);
    this.life.update(dt, this.night || 0, this.player || { x: 0, z: 0 });
    this.look?.update(dt);
  }

  dispose() {
    this.look?.dispose();
    this.seeThrough?.dispose();
    this.emotes?.dispose();
    window.removeEventListener('keydown', this.onTabKey);
    this.journal?.dispose();
    this.atlas?.dispose();
    this.toasts.dispose();
    this.cafe?.dispose();
    this.fishing?.dispose();
    this.story?.dispose();
    this.lightTop?.dispose();
    this.crabs?.dispose();
    this.hops?.dispose();
    this.surprise?.dispose();
    this.village?.dispose();
    this.lock?.dispose();
    this.odd?.dispose();
    this.game.audio.stopAmbience();
    this.games?.dispose();
    this.festGame?.dispose();
    this.play?.dispose();
    this.zipzap?.dispose();
    this.bagUi?.dispose();
    setPictures(null);
    this.flush();
    this.game.roster.save();
    super.dispose();
  }
}

function S_VISITED(save, id) {
  return !!save.visited?.[id];
}
