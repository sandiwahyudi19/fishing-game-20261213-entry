// Dawnwater Angler rules: the day clock, casting, reading the bite, the
// fight on the line, the creel, the shop, the species log and daily quests.
// Pure state and transitions — rendering lives in render.js and scene.js,
// sound requests are queued in game.events for main.js to play.

import {
  SPECIES, SPOTS, BAITS, RODS, REELS, LINES, WEATHERS, VIEW, DEPTH_Y,
  speciesById, spotById, baitById,
} from './data.js';

export const MODE = {
  TITLE: 'title', AIM: 'aim', CHARGE: 'charge', FLY: 'fly', WAIT: 'wait',
  BITE: 'bite', FIGHT: 'fight', CATCH: 'catch', SHOP: 'shop', LOG: 'log',
  DAYEND: 'dayend',
};

const DAY_START_HOUR = 6;
const DAY_END_HOUR = 19.6;
const CAST_HOURS = 0.92;

function rand(game) {
  game.seedState = (game.seedState + 0x6d2b79f5) >>> 0;
  let t = game.seedState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function randRange(game, lo, hi) { return lo + rand(game) * (hi - lo); }
function pickWeighted(game, items, weights) {
  let total = 0;
  for (const w of weights) total += w;
  let roll = rand(game) * total;
  for (let i = 0; i < items.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function quotaForDay(day) { return 80 + day * 40; }
export function creelValue(game) { return game.creel.reduce((sum, f) => sum + f.value, 0); }
export function rodOf(game) { return RODS[game.gear.rod]; }
export function reelOf(game) { return REELS[game.gear.reel]; }
export function lineOf(game) { return LINES[game.gear.line]; }
export function structureX(game) {
  return { pond: 862, channel: 1012, cove: 1118 }[game.spot] || 900;
}

function makeQuest(game) {
  const kinds = [
    { type: 'catch', target: 4, reward: 45, text: 'Land 4 fish today' },
    { type: 'earn', target: 160, reward: 55, text: 'Creel worth 160 coins by dusk' },
    { type: 'rare', target: 1, reward: 70, text: 'Land a rare or legendary fish' },
    { type: 'species', target: 3, reward: 60, text: 'Catch 3 different species today' },
    { type: 'heavy', target: 3, reward: 65, text: 'Land a fish over 3 kg' },
  ];
  const quest = kinds[Math.floor(rand(game) * kinds.length)];
  return { ...quest, progress: 0, done: false, speciesSeen: [] };
}

function spawnAmbient(game) {
  game.ambient = [];
  const locals = SPECIES.filter((s) => s.spots.includes(game.spot));
  for (let i = 0; i < 8; i += 1) {
    const species = locals[Math.floor(rand(game) * locals.length)];
    game.ambient.push({
      species,
      x: randRange(game, 380, 1240),
      y: DEPTH_Y[species.depth] + randRange(game, -46, 46),
      dir: rand(game) < 0.5 ? -1 : 1,
      speed: randRange(game, 14, 38),
      size: randRange(game, 46, 104),
      phase: randRange(game, 0, 9),
    });
  }
}

export function createGame(seed = 20261213) {
  const game = {
    seedState: seed >>> 0,
    mode: MODE.TITLE,
    returnMode: MODE.AIM,
    helpOpen: false,
    time: 0,
    day: 1,
    hour: DAY_START_HOUR,
    coins: 60,
    spot: 'pond',
    unlocked: ['pond'],
    baits: { worm: 10, dough: 5, lure: 2, shrimp: 0 },
    selectedBait: 'worm',
    gear: { rod: 0, reel: 0, line: 0 },
    creel: [],
    log: {},
    totalCaught: 0,
    castsToday: 0,
    caughtToday: 0,
    weather: WEATHERS[0],
    quest: null,
    charge: { power: 0, dir: 1 },
    cast: null,
    bobber: null,
    hookDepth: 1,
    pending: null,
    bite: null,
    fight: null,
    lastCatch: null,
    daySummary: null,
    message: { text: '', until: 0 },
    banner: null,
    particles: [],
    ripples: [],
    ambient: [],
    events: [],
    reeling: false,
    lean: 0,
    reelClickT: 0,
    shotFreeze: false,
  };
  game.quest = makeQuest(game);
  spawnAmbient(game);
  return game;
}

export function say(game, text, seconds = 3.2) {
  game.message = { text, until: game.time + seconds };
}
function sound(game, name) { game.events.push(name); }

export function burst(game, x, y, count, color, speed = 130, gravity = 340, size = 3.4) {
  for (let i = 0; i < count; i += 1) {
    const angle = randRange(game, -Math.PI, 0);
    const v = randRange(game, speed * 0.35, speed);
    game.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: 0, maxLife: randRange(game, 0.4, 0.95),
      color, size: randRange(game, size * 0.5, size * 1.3), gravity,
    });
  }
}
export function ripple(game, x, big = false) {
  game.ripples.push({ x, y: VIEW.surfaceY + 4, r: big ? 16 : 8, max: big ? 92 : 52, life: 0 });
}
function sparkle(game, x, y, color = '#ffd166') {
  for (let i = 0; i < 22; i += 1) {
    game.particles.push({
      x: x + randRange(game, -70, 70), y: y + randRange(game, -46, 46),
      vx: randRange(game, -14, 14), vy: randRange(game, -42, -12),
      life: 0, maxLife: randRange(game, 0.6, 1.4),
      color, size: randRange(game, 1.6, 3.6), gravity: -30,
    });
  }
}

// ---------- choosing what bites ----------

function chooseFish(game) {
  const bait = game.selectedBait;
  const candidates = SPECIES.filter((s) => s.spots.includes(game.spot));
  const weights = candidates.map((s) => {
    let w = [11, 4.6, 1.7, 0.5][s.rarity];
    if (s.bait === bait) w *= 3.4;
    const inHours = game.hour >= s.hours[0] && game.hour <= s.hours[1];
    w *= inHours ? 2.3 : 0.32;
    const depthGap = Math.abs(s.depth - game.hookDepth);
    w *= depthGap === 0 ? 2.7 : depthGap === 1 ? 0.85 : 0.22;
    if (game.weather.id === 'rain' && s.depth === 2) w *= 2.1;
    if (game.cast && game.cast.atStructure && s.rarity >= 1) w *= 1.9;
    if (s.id === 'stormsturgeon' && game.weather.id !== 'rain') w *= 0.04;
    if (s.id === 'dawnfish' && game.hour > 8.6) w *= 0.03;
    if (s.id === 'lanternkoi' && game.hour < 16.5) w *= 0.25;
    return w;
  });
  const species = pickWeighted(game, candidates, weights);
  const sizeRoll = Math.pow(rand(game), 1.35);
  const weight = species.weight[0] + sizeRoll * (species.weight[1] - species.weight[0]);
  const length = species.length[0] + sizeRoll * (species.length[1] - species.length[0]);
  const stars = 1 + Math.min(4, Math.floor(sizeRoll * 5));
  let value = Math.round(species.value * (0.65 + sizeRoll * 0.9) * (0.85 + stars * 0.09));
  if (game.weather.id === 'golden') value = Math.round(value * 1.25);
  return { species, weight, length, stars, value, sizeRoll };
}

// ---------- the cast ----------

export function startDay(game) {
  game.hour = DAY_START_HOUR;
  game.castsToday = 0;
  game.caughtToday = 0;
  game.weather = WEATHERS[Math.floor(rand(game) * WEATHERS.length)];
  game.quest = makeQuest(game);
  game.mode = MODE.AIM;
  spawnAmbient(game);
  say(game, `Day ${game.day} — ${game.weather.name}. ${game.weather.blurb}`, 4.5);
}

export function pressPrimary(game) {
  if (game.helpOpen) { game.helpOpen = false; return; }
  if (game.mode === MODE.AIM) {
    if ((game.baits[game.selectedBait] || 0) <= 0) {
      say(game, `No ${baitById(game.selectedBait).name} left — visit the shop (B).`);
      sound(game, 'denied');
      return;
    }
    game.mode = MODE.CHARGE;
    game.charge = { power: 0, dir: 1 };
  } else if (game.mode === MODE.WAIT || game.mode === MODE.BITE) {
    tryHook(game);
  } else if (game.mode === MODE.FIGHT) {
    game.reeling = true;
  } else if (game.mode === MODE.CATCH) {
    dismissCatch(game);
  }
}

export function releasePrimary(game) {
  if (game.mode === MODE.CHARGE) launchCast(game);
  if (game.mode === MODE.FIGHT) game.reeling = false;
}

function launchCast(game) {
  const power = game.charge.power;
  let targetX = 392 + (power / 100) * 806 * rodOf(game).cast;
  if (game.weather.id === 'breeze') targetX += 42;
  targetX = Math.min(1242, targetX);
  const perfect = power >= 78 && power <= 93;
  game.baits[game.selectedBait] -= 1;
  game.castsToday += 1;
  game.hour += CAST_HOURS;
  game.cast = {
    x: 336, y: 196, t: 0, dur: 0.72 + power / 160,
    fromX: 336, fromY: 196, targetX, power, perfect,
    atStructure: Math.abs(targetX - structureX(game)) < 74,
  };
  game.mode = MODE.FLY;
  sound(game, 'cast');
}

function landCast(game) {
  const x = game.cast.targetX;
  game.bobber = { x, y: VIEW.surfaceY + 2, dip: 0 };
  game.hookDepth = x < 630 ? 0 : x < 945 ? 1 : 2;
  ripple(game, x, game.cast.perfect);
  burst(game, x, VIEW.surfaceY, game.cast.perfect ? 26 : 15, '#dff4fb', 120);
  sound(game, 'plop');
  const zone = ['the shallows', 'mid-water', 'the deep'][game.hookDepth];
  if (game.cast.perfect) say(game, `Perfect cast into ${zone}${game.cast.atStructure ? ` by ${spotById(game.spot).structure}` : ''}. Now read the bobber…`);
  else if (game.cast.atStructure) say(game, `Right by ${spotById(game.spot).structure}. Big fish hold near cover.`);
  else say(game, `Down in ${zone}. W/S changes the hook depth.`);
  const waitBase = randRange(game, 2.6, 6.4);
  const wait = waitBase
    * (game.weather.id === 'rain' ? 0.62 : 1)
    * (game.cast.perfect ? 0.72 : 1)
    * (game.cast.atStructure ? 0.8 : 1);
  game.pending = chooseFish(game);
  game.bite = {
    phase: 'approach', t: 0, wait,
    nibblesLeft: Math.floor(rand(game) * 3.4),
    nibbleAt: wait * randRange(game, 0.35, 0.7),
    dipT: 0, strikeT: 0,
    fishX: x + (rand(game) < 0.5 ? -1 : 1) * randRange(game, 260, 380),
  };
  game.mode = MODE.WAIT;
}

// ---------- reading the bite ----------

function tryHook(game) {
  if (!game.bite) return;
  if (game.bite.phase === 'strike') {
    const t = game.bite.strikeT;
    const perfect = t >= 0.13 && t <= 0.46;
    startFight(game, perfect);
  } else {
    // Struck at a nibble or at nothing: the fish spooks and the bait is gone.
    burst(game, game.bobber.x, VIEW.surfaceY, 18, '#dff4fb', 150);
    ripple(game, game.bobber.x, true);
    sound(game, 'splash');
    say(game, game.bite.phase === 'nibble'
      ? 'That was only a nibble — you pulled the bait from its lips.'
      : 'Too soon. Wait for the big dip and the splash.');
    endCast(game);
  }
}

function endCast(game) {
  game.cast = null;
  game.bobber = null;
  game.pending = null;
  game.bite = null;
  game.fight = null;
  game.reeling = false;
  if (game.hour >= DAY_END_HOUR) finishDay(game);
  else game.mode = MODE.AIM;
}

// ---------- the fight ----------

function startFight(game, perfect) {
  const fish = game.pending;
  const strength = fish.species.fight * (0.75 + fish.sizeRoll * 0.65);
  game.fight = {
    fish,
    dist: perfect ? 0.58 : 0.78,
    stamina: 1,
    tension: perfect ? 34 : 46,
    slack: 0,
    phase: 'calm',
    phaseT: randRange(game, 1.1, 2.0),
    surgeDir: 1,
    perfect,
    x: game.bobber.x,
    y: DEPTH_Y[game.hookDepth],
    jumpT: 0,
    shake: 0,
  };
  game.mode = MODE.FIGHT;
  burst(game, game.bobber.x, VIEW.surfaceY, 30, '#eaf7fd', 190);
  ripple(game, game.bobber.x, true);
  sound(game, perfect ? 'hookPerfect' : 'bite');
  say(game, perfect
    ? `Perfect hook! Something ${fish.species.rarity >= 2 ? 'rare' : 'solid'} is on — hold to reel, ease off on the surge.`
    : 'Hooked! Hold SPACE or mouse to reel. Let it run when it surges.', 3.6);
}

function updateFight(game, dt) {
  const f = game.fight;
  const species = f.fish.species;
  const strength = species.fight * (0.75 + f.fish.sizeRoll * 0.65) * (0.45 + f.stamina * 0.55);
  f.phaseT -= dt;
  if (f.phase === 'calm' && f.phaseT <= 0) {
    f.phase = 'telegraph';
    f.phaseT = 0.72;
    f.surgeDir = rand(game) < 0.5 ? -1 : 1;
    f.shake = 1;
  } else if (f.phase === 'telegraph' && f.phaseT <= 0) {
    f.phase = 'surge';
    f.phaseT = randRange(game, 0.85, 1.35);
    sound(game, 'surge');
    if (f.y < VIEW.surfaceY + 90) {
      burst(game, f.x, VIEW.surfaceY, 22, '#eaf7fd', 170);
      ripple(game, f.x, true);
      sound(game, 'splash');
    }
  } else if (f.phase === 'surge' && f.phaseT <= 0) {
    f.phase = 'calm';
    f.phaseT = randRange(game, 1.0, 2.2) / (0.6 + strength * 0.5);
    f.shake = 0;
  }

  const countered = game.lean !== 0 && game.lean === -f.surgeDir;
  const wrongLean = game.lean !== 0 && game.lean === f.surgeDir;
  let tensionDelta = -46; // the line relaxes when you give it room
  if (game.reeling) {
    tensionDelta += (30 + strength * 26) * rodOf(game).cushion;
    const reelRate = 0.155 * reelOf(game).speed * (1.25 - strength * 0.42);
    f.dist -= Math.max(0.035, reelRate) * dt;
    game.reelClickT -= dt;
    if (game.reelClickT <= 0) { sound(game, 'reelClick'); game.reelClickT = 0.09; }
  }
  if (f.phase === 'surge') {
    f.dist += 0.085 * strength * dt * (game.reeling ? 0.45 : 1);
    tensionDelta += (game.reeling ? 52 : 13) * strength * rodOf(game).cushion;
    if (countered) tensionDelta -= 30;
    if (wrongLean) tensionDelta += 20;
  }
  if (f.phase === 'telegraph') tensionDelta += 7 * strength;
  f.tension = Math.max(0, Math.min(170, f.tension + tensionDelta * dt));
  f.dist = Math.max(0, Math.min(1.02, f.dist));

  // Stamina drains fastest while the tension needle sits in the green.
  const inGreen = f.tension >= 34 && f.tension <= 78;
  if (inGreen) f.stamina -= dt * (0.055 + strength * 0.03);
  if (f.phase === 'surge') f.stamina -= dt * 0.045;
  f.stamina = Math.max(0, f.stamina);
  if (f.stamina <= 0) f.dist -= dt * 0.05;

  // Slack line lets the hook work loose.
  if (f.tension < 9 && f.phase !== 'surge') f.slack += dt * 0.55;
  else f.slack = Math.max(0, f.slack - dt * 0.8);

  const targetX = 392 + f.dist * (game.cast.targetX - 392) + (f.phase === 'surge' ? f.surgeDir * 46 : 0);
  f.x += (targetX - f.x) * Math.min(1, dt * 5);
  const homeY = DEPTH_Y[species.depth] + Math.sin(game.time * 2.1) * 14;
  f.y += (homeY - f.y) * Math.min(1, dt * 2.4);
  if (f.dist < 0.3 && rand(game) < dt * 0.35) {
    f.jumpT = 0.55;
    burst(game, f.x, VIEW.surfaceY, 26, '#eaf7fd', 210);
    ripple(game, f.x, true);
    sound(game, 'splash');
  }
  if (f.jumpT > 0) f.jumpT -= dt;

  if (f.tension >= lineOf(game).strength) {
    sound(game, 'snap');
    burst(game, f.x, VIEW.surfaceY, 20, '#ffffff', 160);
    say(game, `The ${lineOf(game).name.toLowerCase()} snapped! Ease off when it surges, and lean against the run.`, 4);
    endCast(game);
    return;
  }
  if (f.slack >= 1) {
    sound(game, 'slip');
    say(game, 'Too much slack — the hook slipped free. Keep gentle pressure on.');
    endCast(game);
    return;
  }
  if (f.dist <= 0.035) landFish(game);
}

function landFish(game) {
  const f = game.fight;
  const fish = f.fish;
  const entry = {
    speciesId: fish.species.id,
    weight: fish.weight,
    length: fish.length,
    stars: fish.stars,
    value: fish.value,
    perfect: f.perfect,
  };
  const isNew = !game.log[fish.species.id];
  game.creel.push(entry);
  game.totalCaught += 1;
  game.caughtToday += 1;
  const record = game.log[fish.species.id] || { count: 0, best: 0 };
  record.count += 1;
  record.best = Math.max(record.best, fish.weight);
  game.log[fish.species.id] = record;
  game.lastCatch = { ...entry, isNew };
  updateQuest(game, entry);
  burst(game, 392, VIEW.surfaceY, 34, '#eaf7fd', 220);
  ripple(game, 392, true);
  sparkle(game, 640, 330, fish.species.rarity >= 2 ? '#ffd166' : '#bfe8d8');
  sound(game, 'splash');
  sound(game, 'catchFanfare');
  game.mode = MODE.CATCH;
  game.fight = null;
  game.reeling = false;
}

function updateQuest(game, entry) {
  const q = game.quest;
  if (!q || q.done) return;
  if (q.type === 'catch') q.progress = game.caughtToday;
  if (q.type === 'earn') q.progress = creelValue(game);
  if (q.type === 'rare' && speciesById(entry.speciesId).rarity >= 2) q.progress = 1;
  if (q.type === 'heavy') q.progress = Math.max(q.progress, entry.weight);
  if (q.type === 'species') {
    if (!q.speciesSeen.includes(entry.speciesId)) q.speciesSeen.push(entry.speciesId);
    q.progress = q.speciesSeen.length;
  }
  if (q.progress >= q.target) {
    q.done = true;
    game.coins += q.reward;
    game.banner = { text: `Quest complete! +${q.reward} coins`, until: game.time + 3.4 };
    sound(game, 'coin');
  }
}

function dismissCatch(game) {
  game.lastCatch = null;
  endCast(game);
}

// ---------- day end, shop, log ----------

function finishDay(game) {
  const quota = quotaForDay(game.day);
  const worth = creelValue(game);
  const met = worth >= quota;
  game.daySummary = {
    day: game.day, caught: game.caughtToday, casts: game.castsToday,
    worth, quota, met, bonus: met ? 40 + game.day * 10 : 0,
    questDone: game.quest.done, questText: game.quest.text,
  };
  if (met) game.coins += game.daySummary.bonus;
  game.mode = MODE.DAYEND;
  sound(game, 'dayEnd');
}

export function sellCreel(game) {
  const worth = creelValue(game);
  if (worth <= 0) return 0;
  game.coins += worth;
  game.creel = [];
  sound(game, 'coin');
  return worth;
}

export function handleAction(game, id) {
  sound(game, 'uiClick');
  if (id === 'start') { startDay(game); return; }
  if (id === 'help') { game.helpOpen = true; return; }
  if (id === 'closeHelp') { game.helpOpen = false; return; }
  if (id.startsWith('spot:')) {
    const spotId = id.slice(5);
    if (game.unlocked.includes(spotId)) {
      game.spot = spotId;
      spawnAmbient(game);
      say(game, `${spotById(spotId).name} — ${spotById(spotId).blurb}`);
    }
    return;
  }
  if (id.startsWith('bait:')) {
    game.selectedBait = id.slice(5);
    say(game, `${baitById(game.selectedBait).name} on the hook. ${baitById(game.selectedBait).blurb}`);
    return;
  }
  if (id === 'shop' || id === 'log') {
    game.returnMode = game.mode === MODE.TITLE ? MODE.TITLE : MODE.AIM;
    game.mode = id === 'shop' ? MODE.SHOP : MODE.LOG;
    return;
  }
  if (id === 'back') { game.mode = game.returnMode; return; }
  if (id === 'sell') {
    const worth = sellCreel(game);
    say(game, worth > 0 ? `Sold the creel for ${worth} coins.` : 'The creel is empty.');
    return;
  }
  if (id.startsWith('buyBait:')) {
    const bait = baitById(id.slice(8));
    if (game.coins < bait.price) { sound(game, 'denied'); say(game, 'Not enough coins.'); return; }
    game.coins -= bait.price;
    game.baits[bait.id] = (game.baits[bait.id] || 0) + bait.pack;
    sound(game, 'buy');
    say(game, `Bought ${bait.pack} × ${bait.name}.`);
    return;
  }
  const gearBuys = { buyRod: ['rod', RODS], buyReel: ['reel', REELS], buyLine: ['line', LINES] };
  if (gearBuys[id]) {
    const [key, tiers] = gearBuys[id];
    const next = tiers[game.gear[key] + 1];
    if (!next) return;
    if (game.coins < next.price) { sound(game, 'denied'); say(game, `The ${next.name} costs ${next.price} coins.`); return; }
    game.coins -= next.price;
    game.gear[key] += 1;
    sound(game, 'buy');
    say(game, `${next.name} equipped. ${next.blurb}`);
    return;
  }
  if (id.startsWith('unlock:')) {
    const spot = spotById(id.slice(7));
    if (game.unlocked.includes(spot.id)) return;
    if (game.coins < spot.unlock) { sound(game, 'denied'); say(game, `${spot.name} opens for ${spot.unlock} coins.`); return; }
    game.coins -= spot.unlock;
    game.unlocked.push(spot.id);
    game.spot = spot.id;
    spawnAmbient(game);
    sound(game, 'buy');
    say(game, `${spot.name} unlocked! ${spot.blurb}`);
    return;
  }
  if (id === 'nextDay') {
    sellCreel(game);
    game.day += 1;
    startDay(game);
    return;
  }
  if (id === 'continue') { dismissCatch(game); return; }
}

export function adjustDepth(game, delta) {
  if (game.mode !== MODE.WAIT && game.mode !== MODE.BITE) return;
  game.hookDepth = Math.max(0, Math.min(2, game.hookDepth + delta));
  say(game, `Hook sinking to ${['the shallows', 'mid-water', 'the deep'][game.hookDepth]}.`, 1.6);
}

// ---------- per-frame update ----------

function updateAmbient(game, dt) {
  for (const fish of game.ambient) {
    fish.x += fish.dir * fish.speed * dt;
    fish.phase += dt * 3.2;
    if (fish.x > 1300) { fish.x = 1300; fish.dir = -1; }
    if (fish.x < 340) { fish.x = 340; fish.dir = 1; }
  }
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life += dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  game.particles = game.particles.filter((p) => p.life < p.maxLife);
  for (const r of game.ripples) { r.life += dt; r.r += dt * 74; }
  game.ripples = game.ripples.filter((r) => r.r < r.max);
}

function updateWait(game, dt) {
  const bite = game.bite;
  bite.t += dt;
  // The interested fish glides toward the hook as the wait runs down.
  const hookX = game.bobber.x;
  const approach = Math.min(1, bite.t / bite.wait);
  bite.fishX += (hookX - bite.fishX) * Math.min(1, dt * (0.4 + approach * 1.6));
  if (bite.dipT > 0) bite.dipT -= dt;
  game.bobber.dip = bite.dipT > 0 ? Math.sin((bite.dipT / 0.42) * Math.PI) * 7 : 0;

  if (bite.phase === 'approach') {
    if (bite.nibblesLeft > 0 && bite.t >= bite.nibbleAt) {
      bite.phase = 'nibble';
      bite.dipT = 0.42;
      bite.nibblesLeft -= 1;
      bite.nibbleAt = bite.t + randRange(game, 0.9, 1.9);
      ripple(game, game.bobber.x);
      sound(game, 'nibble');
    } else if (bite.t >= bite.wait) {
      bite.phase = 'strike';
      bite.strikeT = 0;
      game.mode = MODE.BITE;
      burst(game, game.bobber.x, VIEW.surfaceY, 24, '#eaf7fd', 175);
      ripple(game, game.bobber.x, true);
      sound(game, 'bite');
    }
  } else if (bite.phase === 'nibble') {
    if (bite.dipT <= 0) bite.phase = 'approach';
  }
}

function updateBite(game, dt) {
  const bite = game.bite;
  bite.strikeT += dt;
  game.bobber.dip = 13 + Math.sin(game.time * 26) * 3;
  if (bite.strikeT > 0.92) {
    say(game, 'It spat the hook. Strike on the splash, not after it.');
    sound(game, 'slip');
    endCast(game);
  }
}

export function update(game, dt) {
  if (game.shotFreeze) return;
  game.time += dt;
  updateAmbient(game, dt);
  updateParticles(game, dt);
  if (game.mode === MODE.CHARGE) {
    game.charge.power += game.charge.dir * dt * 118;
    if (game.charge.power >= 100) { game.charge.power = 100; game.charge.dir = -1; }
    if (game.charge.power <= 0) { game.charge.power = 0; game.charge.dir = 1; }
  } else if (game.mode === MODE.FLY) {
    const cast = game.cast;
    cast.t += dt;
    const k = Math.min(1, cast.t / cast.dur);
    cast.x = cast.fromX + (cast.targetX - cast.fromX) * k;
    cast.y = cast.fromY + (VIEW.surfaceY - cast.fromY) * k - Math.sin(k * Math.PI) * (120 + cast.power * 1.15);
    if (k >= 1) landCast(game);
  } else if (game.mode === MODE.WAIT) {
    updateWait(game, dt);
  } else if (game.mode === MODE.BITE) {
    updateBite(game, dt);
  } else if (game.mode === MODE.FIGHT) {
    updateFight(game, dt);
  }
}
