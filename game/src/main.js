// Dawnwater Angler entry point: canvas setup, mouse and keyboard input,
// the frame loop, sound dispatch, saved progress, and the staged scenes
// behind ?shot=cover|catch|shop|log|title that the screenshots are taken
// from — each one a real game state rendered by the real renderer.

import { VIEW, speciesById } from './data.js';
import {
  MODE, createGame, update, pressPrimary, releasePrimary,
  handleAction, adjustDepth, say,
} from './state.js';
import { drawGame, buttonsFor } from './render.js';
import { ensureAudio, sounds, toggleMute, startAmbient } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || 20261213;

const game = createGame(seed);
game.mouse = { x: -99, y: -99 };
window.__dawnwater = game;

const SAVE_KEY = 'dawnwater-angler-save-v1';
function saveProgress() {
  if (shot) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      day: game.day, coins: game.coins, spot: game.spot,
      unlocked: game.unlocked, baits: game.baits, gear: game.gear,
      log: game.log, totalCaught: game.totalCaught,
    }));
  } catch { /* private mode: play without saving */ }
}
function loadProgress() {
  if (shot || params.has('fresh')) return;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const save = JSON.parse(raw);
    game.day = save.day || 1;
    game.coins = save.coins ?? 60;
    game.spot = save.spot || 'pond';
    game.unlocked = save.unlocked || ['pond'];
    game.baits = { ...game.baits, ...save.baits };
    game.gear = { ...game.gear, ...save.gear };
    game.log = save.log || {};
    game.totalCaught = save.totalCaught || 0;
  } catch { /* a corrupt save never blocks the water */ }
}
loadProgress();

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  canvas.style.left = `${Math.floor((innerWidth - VIEW.width * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((innerHeight - VIEW.height * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', fitCanvas);
fitCanvas();

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}
function buttonAt(x, y) {
  return buttonsFor(game).find((b) => !b.disabled
    && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}

canvas.addEventListener('pointermove', (event) => {
  game.mouse = toGameCoords(event);
});
canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  startAmbient(game.hour);
  const { x, y } = toGameCoords(event);
  game.mouse = { x, y };
  const button = buttonAt(x, y);
  if (button) {
    handleAction(game, button.id);
    saveProgress();
    return;
  }
  pressPrimary(game);
});
addEventListener('pointerup', () => releasePrimary(game));

const BAIT_KEYS = ['worm', 'dough', 'lure', 'shrimp'];
addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  ensureAudio();
  startAmbient(game.hour);
  if (key === ' ' || key === 'enter') {
    event.preventDefault();
    if (game.mode === MODE.TITLE) handleAction(game, 'start');
    else if (game.mode === MODE.DAYEND && key === 'enter') handleAction(game, 'nextDay');
    else pressPrimary(game);
  } else if (key === 'a' || key === 'arrowleft') game.lean = -1;
  else if (key === 'd' || key === 'arrowright') game.lean = 1;
  else if (key === 'w' || key === 'arrowup') adjustDepth(game, -1);
  else if (key === 's' || key === 'arrowdown') adjustDepth(game, 1);
  else if (key >= '1' && key <= '4') handleAction(game, `bait:${BAIT_KEYS[Number(key) - 1]}`);
  else if (key === 'b') handleAction(game, game.mode === MODE.SHOP ? 'back' : 'shop');
  else if (key === 'l') handleAction(game, game.mode === MODE.LOG ? 'back' : 'log');
  else if (key === 'h') game.helpOpen = !game.helpOpen;
  else if (key === 'm') say(game, toggleMute() ? 'Sound off.' : 'Sound on.', 1.6);
  else if (key === 'escape') {
    if (game.helpOpen) game.helpOpen = false;
    else if (game.mode === MODE.SHOP || game.mode === MODE.LOG) handleAction(game, 'back');
  }
  saveProgress();
});
addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ') releasePrimary(game);
  if ((key === 'a' || key === 'arrowleft') && game.lean < 0) game.lean = 0;
  if ((key === 'd' || key === 'arrowright') && game.lean > 0) game.lean = 0;
});
addEventListener('beforeunload', saveProgress);

function drainSounds() {
  for (const name of game.events) {
    if (name === 'catchFanfare') {
      const rarity = game.lastCatch ? speciesById(game.lastCatch.speciesId).rarity : 0;
      sounds.catchFanfare(rarity);
    } else if (sounds[name]) sounds[name]();
  }
  game.events.length = 0;
}

let last = performance.now();
let saveTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(game, dt);
  drainSounds();
  drawGame(ctx, game);
  if (game.message.text && statusEl.textContent !== game.message.text) {
    statusEl.textContent = game.message.text;
  }
  saveTimer += dt;
  if (saveTimer > 4) { saveTimer = 0; saveProgress(); }
  requestAnimationFrame(frame);
}

// ---------- screenshot staging: real states, frozen for the camera ----------

function stagedCreel(game, entries) {
  game.creel = entries.map(([speciesId, weight, length, stars, value]) => ({
    speciesId, weight, length, stars, value, perfect: stars >= 4,
  }));
  game.caughtToday = entries.length;
}

function stageShot(name) {
  game.shotFreeze = true;
  game.time = 14.35;
  if (name === 'cover') {
    // Dusk at Lantern Cove, a Lantern Koi on the line, surge telegraphed.
    game.day = 3;
    game.hour = 18.25;
    game.coins = 486;
    game.spot = 'cove';
    game.unlocked = ['pond', 'channel', 'cove'];
    game.gear = { rod: 1, reel: 1, line: 1 };
    game.selectedBait = 'dough';
    game.baits = { worm: 8, dough: 6, lure: 3, shrimp: 4 };
    game.quest = { type: 'rare', target: 1, reward: 70, text: 'Land a rare or legendary fish', progress: 0, done: false, speciesSeen: [] };
    stagedCreel(game, [
      ['copperbream', 1.42, 38, 3, 41],
      ['moonfish', 1.18, 41, 3, 96],
      ['willowcarp', 2.3, 49, 4, 29],
      ['nightcatfish', 4.1, 72, 3, 63],
      ['glasseel', 0.82, 74, 4, 104],
    ]);
    game.mode = MODE.FIGHT;
    game.cast = { x: 1118, y: VIEW.surfaceY, targetX: 1118, power: 88, perfect: true, atStructure: true };
    game.bobber = { x: 1118, y: VIEW.surfaceY, dip: 0 };
    game.hookDepth = 1;
    const species = speciesById('lanternkoi');
    game.fight = {
      fish: { species, weight: 2.86, length: 57, stars: 4, value: 148, sizeRoll: 0.72 },
      dist: 0.42, stamina: 0.58, tension: 61, slack: 0,
      phase: 'telegraph', phaseT: 0.5, surgeDir: 1, perfect: true,
      x: 712, y: 408, jumpT: 0, shake: 1,
    };
    game.lean = -1;
    game.reeling = true;
    say(game, 'Perfect hook! A Lantern Koi — lean left against the surge!', 99);
  } else if (name === 'catch') {
    // Sunrise at the pond: the legendary Golden Dawnfish, first ever.
    game.day = 2;
    game.hour = 7.05;
    game.coins = 214;
    game.spot = 'pond';
    game.unlocked = ['pond', 'channel'];
    game.selectedBait = 'lure';
    game.quest = { type: 'catch', target: 4, reward: 45, text: 'Land 4 fish today', progress: 3, done: false, speciesSeen: [] };
    stagedCreel(game, [
      ['sunperch', 0.42, 22, 3, 12],
      ['willowcarp', 1.9, 45, 3, 24],
      ['dawnfish', 2.24, 52, 5, 338],
    ]);
    game.log = { sunperch: { count: 6, best: 0.51 }, willowcarp: { count: 3, best: 2.6 }, dawnfish: { count: 1, best: 2.24 } };
    game.lastCatch = { speciesId: 'dawnfish', weight: 2.24, length: 52, stars: 5, value: 338, perfect: true, isNew: true };
    game.mode = MODE.CATCH;
  } else if (name === 'shop') {
    game.day = 3;
    game.hour = 17.8;
    game.coins = 512;
    game.spot = 'cove';
    game.unlocked = ['pond', 'cove'];
    game.gear = { rod: 1, reel: 1, line: 0 };
    game.baits = { worm: 7, dough: 4, lure: 2, shrimp: 5 };
    stagedCreel(game, [
      ['moonfish', 1.64, 45, 4, 121],
      ['lanternkoi', 2.2, 52, 3, 132],
      ['nightcatfish', 5.3, 81, 4, 79],
      ['copperbream', 1.1, 34, 2, 33],
      ['glasseel', 0.66, 68, 3, 88],
      ['willowcarp', 2.8, 54, 4, 34],
    ]);
    game.mode = MODE.SHOP;
  } else if (name === 'log') {
    game.day = 4;
    game.hour = 18.4;
    game.coins = 640;
    game.spot = 'cove';
    game.unlocked = ['pond', 'channel', 'cove'];
    game.totalCaught = 47;
    game.log = {
      sunperch: { count: 9, best: 0.54 }, mudminnow: { count: 7, best: 0.26 },
      willowcarp: { count: 6, best: 3.1 }, reedpike: { count: 3, best: 3.4 },
      copperbream: { count: 5, best: 1.9 }, jadetrout: { count: 2, best: 1.7 },
      nightcatfish: { count: 4, best: 6.2 }, glasseel: { count: 2, best: 1.05 },
      moonfish: { count: 3, best: 2.0 }, lanternkoi: { count: 1, best: 2.86 },
    };
    game.mode = MODE.LOG;
  } else {
    // Title at dawn over the pond, two waters open.
    game.day = 2;
    game.hour = 6.7;
    game.coins = 238;
    game.unlocked = ['pond', 'channel'];
    game.totalCaught = 19;
    game.log = { sunperch: { count: 5, best: 0.5 }, willowcarp: { count: 3, best: 2.4 }, reedpike: { count: 1, best: 2.2 } };
    game.mode = MODE.TITLE;
  }
  // A few splash particles frozen mid-air for the action shots.
  if (name === 'cover') {
    for (let i = 0; i < 30; i += 1) {
      game.particles.push({
        x: 712 + Math.sin(i * 2.4) * 70, y: VIEW.surfaceY - Math.abs(Math.sin(i * 1.3)) * 74,
        vx: 0, vy: 0, life: 0.2, maxLife: 1, color: '#eaf7fd',
        size: 2 + (i % 4), gravity: 0,
      });
    }
    game.ripples.push({ x: 712, y: VIEW.surfaceY + 4, r: 44, max: 92, life: 0 });
    game.ripples.push({ x: 1118, y: VIEW.surfaceY + 4, r: 26, max: 70, life: 0 });
  }
}

if (shot) stageShot(shot);
requestAnimationFrame(frame);
