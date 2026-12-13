// Drawing the game: the scene from scene.js, the fish from fish-art.js, and
// every interface layer — HUD, bait and spot pickers, the charge and tension
// meters, the catch card, the shop, the species log and the day's reckoning.
// buttonsFor() is the single source of click regions, drawn and hit-tested
// from the same list so they can never drift apart.

import {
  SPECIES, SPOTS, BAITS, RODS, REELS, LINES, VIEW, DEPTH_Y,
  RARITY_NAMES, RARITY_COLORS, speciesById, spotById, baitById,
} from './data.js';
import {
  MODE, creelValue, quotaForDay, rodOf, reelOf, lineOf, structureX,
} from './state.js';
import { drawBackdrop, drawSurface, drawPierAndAngler, drawWeather, rodTip } from './scene.js';
import { drawFish } from './fish-art.js';

const INK = '#17303e';
const PAPER = 'rgba(250,246,232,0.96)';
const PAPER_EDGE = '#c9b183';
const ACCENT = '#c95f3d';
const GOLD = '#e8a13c';

export function clockText(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function panel(ctx, x, y, w, h, radius = 18) {
  ctx.fillStyle = 'rgba(10,32,44,0.28)';
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 7, w, h, radius);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = PAPER_EDGE;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 17, weight = 600, color = INK, align = 'left', font = 'system-ui, sans-serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}

function drawButton(ctx, b, game) {
  const hover = game.mouse && game.mouse.x >= b.x && game.mouse.x <= b.x + b.w
    && game.mouse.y >= b.y && game.mouse.y <= b.y + b.h;
  ctx.fillStyle = b.disabled ? 'rgba(120,130,128,0.85)'
    : b.primary ? (hover ? '#dd7049' : ACCENT)
    : b.selected ? '#2e6e5e'
    : hover ? '#fffdf4' : 'rgba(250,246,232,0.94)';
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.strokeStyle = b.primary ? '#9c4526' : b.selected ? '#1f4d40' : PAPER_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  const color = b.primary || b.selected ? '#ffffff' : INK;
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + (b.sub ? -2 : 6),
    { size: b.fontSize || 17, weight: 700, color, align: 'center' });
  if (b.sub) {
    text(ctx, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 18,
      { size: 13, weight: 600, color: b.primary || b.selected ? '#ffe9d9' : '#5c6e66', align: 'center' });
  }
}

export function buttonsFor(game) {
  const buttons = [];
  const add = (id, x, y, w, h, label, opts = {}) => buttons.push({ id, x, y, w, h, label, ...opts });
  if (game.helpOpen) {
    add('closeHelp', 540, 612, 200, 46, 'Back to the water', { primary: true });
    return buttons;
  }
  if (game.mode === MODE.TITLE) {
    SPOTS.forEach((spot, i) => {
      const unlocked = game.unlocked.includes(spot.id);
      add(`spot:${spot.id}`, 196 + i * 304, 402, 284, 118,
        unlocked ? spot.name : `${spot.name} · ${spot.unlock}c`,
        { selected: game.spot === spot.id, disabled: !unlocked, fontSize: 21 });
    });
    add('start', 490, 548, 300, 58, `Start Day ${game.day}`, { primary: true, fontSize: 23 });
    add('log', 196, 548, 150, 58, 'Fish Log');
    add('shop', 934, 548, 150, 58, 'Shop');
    add('help', 1136, 18, 118, 42, 'How to play', { fontSize: 15 });
    return buttons;
  }
  if (game.mode === MODE.SHOP) {
    add('back', 1064, 624, 160, 48, 'Done', { primary: true });
    add('sell', 86, 548, 330, 52, `Sell creel · ${creelValue(game)} coins`,
      { primary: creelValue(game) > 0, disabled: creelValue(game) <= 0 });
    BAITS.forEach((bait, i) => {
      add(`buyBait:${bait.id}`, 1018, 150 + i * 62, 150, 46, `Buy ×${bait.pack} · ${bait.price}c`, { fontSize: 15 });
    });
    add('buyRod', 1018, 412, 150, 46, gearLabel(game, 'rod', RODS), { fontSize: 15, disabled: game.gear.rod >= 2 });
    add('buyReel', 1018, 466, 150, 46, gearLabel(game, 'reel', REELS), { fontSize: 15, disabled: game.gear.reel >= 2 });
    add('buyLine', 1018, 520, 150, 46, gearLabel(game, 'line', LINES), { fontSize: 15, disabled: game.gear.line >= 2 });
    SPOTS.filter((s) => !game.unlocked.includes(s.id)).forEach((spot, i) => {
      add(`unlock:${spot.id}`, 470 + i * 270, 624, 254, 48, `Open ${spot.name} · ${spot.unlock}c`, { fontSize: 15 });
    });
    return buttons;
  }
  if (game.mode === MODE.LOG) {
    add('back', 1064, 624, 160, 48, 'Done', { primary: true });
    add('shop', 886, 624, 160, 48, 'Shop');
    return buttons;
  }
  if (game.mode === MODE.CATCH) {
    add('continue', 540, 588, 220, 52, 'Keep fishing', { primary: true, fontSize: 19 });
    return buttons;
  }
  if (game.mode === MODE.DAYEND) {
    add('sell', 420, 560, 210, 54, `Sell creel · ${creelValue(game)}c`,
      { disabled: creelValue(game) <= 0 });
    add('nextDay', 656, 560, 220, 54, `Start Day ${game.day + 1}`, { primary: true, fontSize: 19 });
    return buttons;
  }
  // On the water: HUD buttons, bait chips and spot chips.
  add('shop', 1006, 14, 86, 40, 'Shop (B)', { fontSize: 14 });
  add('log', 1100, 14, 86, 40, 'Log (L)', { fontSize: 14 });
  add('help', 1194, 14, 72, 40, 'Help', { fontSize: 14 });
  if (game.mode === MODE.AIM || game.mode === MODE.CHARGE) {
    BAITS.forEach((bait, i) => {
      add(`bait:${bait.id}`, 22 + i * 168, 648, 158, 56,
        `${bait.name} ×${game.baits[bait.id] || 0}`,
        { selected: game.selectedBait === bait.id, fontSize: 15, sub: baitHint(bait.id) });
    });
    SPOTS.forEach((spot, i) => {
      const unlocked = game.unlocked.includes(spot.id);
      add(`spot:${spot.id}`, 806 + i * 152, 648, 144, 56,
        unlocked ? spot.name : `🔒 ${spot.unlock}c`,
        { selected: game.spot === spot.id, disabled: !unlocked, fontSize: 14 });
    });
  }
  return buttons;
}

function gearLabel(game, key, tiers) {
  const next = tiers[game.gear[key] + 1];
  return next ? `Upgrade · ${next.price}c` : 'Best owned';
}
function baitHint(id) {
  return { worm: 'perch · bream', dough: 'carp · koi', lure: 'pike · trout', shrimp: 'deep · night' }[id];
}

// ---------- scene layers ----------

function drawAmbientFish(ctx, game) {
  for (const fish of game.ambient) {
    ctx.save();
    ctx.translate(fish.x, fish.y + Math.sin(game.time * 1.3 + fish.phase) * 7);
    drawFish(ctx, fish.species, fish.size, {
      wiggle: 0.8, phase: fish.phase, alpha: 0.5, flip: fish.dir < 0,
      glow: game.hour > 17.4 && ['lanternkoi', 'moonfish', 'dawnfish'].includes(fish.species.id) ? 0.7 : 0,
    });
    ctx.restore();
  }
}

function drawPendingFish(ctx, game) {
  if (!game.pending || !game.bite || !game.bobber) return;
  if (game.mode !== MODE.WAIT && game.mode !== MODE.BITE) return;
  const species = game.pending.species;
  const size = Math.min(196, 52 + game.pending.length * 1.35);
  const y = DEPTH_Y[game.hookDepth] + Math.sin(game.time * 2.4) * 6;
  const flip = game.bite.fishX > game.bobber.x;
  ctx.save();
  ctx.translate(game.bite.fishX, y);
  if (game.bite.phase === 'strike') ctx.rotate(flip ? 0.35 : -0.35);
  drawFish(ctx, species, size, {
    wiggle: game.bite.phase === 'strike' ? 1.5 : 0.9,
    phase: game.time * (game.bite.phase === 'strike' ? 16 : 7),
    silhouette: 'rgba(16,44,58,0.62)', flip,
  });
  ctx.restore();
}

function drawFightFish(ctx, game) {
  if (game.mode !== MODE.FIGHT || !game.fight) return;
  const f = game.fight;
  const species = f.fish.species;
  const size = Math.min(228, 66 + f.fish.length * 1.5);
  let y = f.y;
  let angle = Math.sin(game.time * 3.1) * 0.14;
  if (f.jumpT > 0) {
    const k = 1 - f.jumpT / 0.55;
    y = VIEW.surfaceY - Math.sin(k * Math.PI) * 96;
    angle = -0.7 + k * 1.4;
  }
  if (f.phase === 'telegraph') angle += Math.sin(game.time * 34) * 0.06;
  ctx.save();
  ctx.translate(f.x, y);
  ctx.rotate(angle);
  drawFish(ctx, species, size, {
    wiggle: f.phase === 'surge' ? 1.6 : 1.05,
    phase: game.time * (f.phase === 'surge' ? 17 : 10),
    flip: true,
    glow: game.hour > 17.2 && species.rarity >= 2 ? 0.85 : 0,
  });
  ctx.restore();
  return { x: f.x - size * 0.48, y };
}

function drawLineAndBobber(ctx, game, fightMouth) {
  const { tip } = rodTip(game);
  ctx.strokeStyle = 'rgba(250,252,250,0.9)';
  ctx.lineWidth = 1.8;
  const lineTo = (x, y, sag) => {
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + x) / 2, (tip.y + y) / 2 + sag, x, y);
    ctx.stroke();
  };
  if (game.mode === MODE.FLY && game.cast) {
    lineTo(game.cast.x, game.cast.y, 26);
    drawBobber(ctx, game.cast.x, game.cast.y, 0);
    drawHook(ctx, game, game.cast.x, game.cast.y + 16);
  } else if ((game.mode === MODE.WAIT || game.mode === MODE.BITE) && game.bobber) {
    const bobY = VIEW.surfaceY + Math.sin(game.time * 2.2 + game.bobber.x * 0.045) * 2.2 + game.bobber.dip;
    lineTo(game.bobber.x, bobY - 8, 34);
    const hookY = DEPTH_Y[game.hookDepth];
    ctx.strokeStyle = 'rgba(240,250,252,0.55)';
    ctx.beginPath();
    ctx.moveTo(game.bobber.x, bobY);
    ctx.quadraticCurveTo(game.bobber.x + 9, (bobY + hookY) / 2, game.bobber.x, hookY);
    ctx.stroke();
    drawHook(ctx, game, game.bobber.x, hookY);
    drawBobber(ctx, game.bobber.x, bobY, game.bobber.dip);
    if (game.mode === MODE.BITE) {
      const pulse = 1 + Math.sin(game.time * 18) * 0.16;
      ctx.save();
      ctx.translate(game.bobber.x + 30, bobY - 58);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#e84a3c';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, '!', 0, 11, { size: 32, weight: 900, color: '#fff', align: 'center' });
      ctx.restore();
      text(ctx, 'STRIKE!', game.bobber.x, bobY - 102,
        { size: 27, weight: 900, color: '#ffffff', align: 'center' });
    } else if (game.bite && game.bite.phase === 'nibble') {
      text(ctx, '… nibble …', game.bobber.x, VIEW.surfaceY - 44,
        { size: 19, weight: 700, color: 'rgba(255,255,255,0.92)', align: 'center' });
    }
  } else if (game.mode === MODE.FIGHT && fightMouth) {
    const tension = game.fight.tension;
    ctx.strokeStyle = tension > 82 ? 'rgba(255,120,100,0.98)' : 'rgba(250,252,250,0.95)';
    ctx.lineWidth = tension > 82 ? 2.6 : 1.9;
    lineTo(fightMouth.x, fightMouth.y, Math.max(2, 30 - tension * 0.34));
  } else if (game.mode === MODE.AIM || game.mode === MODE.CHARGE || game.mode === MODE.TITLE) {
    const swing = Math.sin(game.time * 1.7) * 7;
    const bx = tip.x + 16 + swing;
    const by = tip.y + 92;
    lineTo(bx, by, 4);
    drawBobber(ctx, bx, by, 0);
    drawHook(ctx, game, bx, by + 17);
  }
}

function drawBobber(ctx, x, y, dip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(x) * 0.1 + dip * 0.012);
  ctx.fillStyle = '#e84a3c';
  ctx.beginPath();
  ctx.arc(0, 0, 10, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f6f2e6';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#2c3a44';
  ctx.fillRect(-1.6, -19, 3.2, 10);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, -20, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHook(ctx, game, x, y) {
  const bait = baitById(game.selectedBait);
  const colors = { worm: '#c97a8a', dough: '#e8c97a', lure: '#c8d4dc', shrimp: '#a8f0d8' };
  if (bait.id === 'shrimp') {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
    glow.addColorStop(0, 'rgba(140,255,214,0.55)');
    glow.addColorStop(1, 'rgba(140,255,214,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 36, y - 36, 72, 72);
  }
  ctx.fillStyle = colors[bait.id];
  ctx.beginPath();
  ctx.ellipse(x, y, bait.id === 'lure' ? 11 : 7, bait.id === 'lure' ? 4.5 : 6, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8e2e8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 3, y + 6, 6, -0.4, Math.PI * 1.15);
  ctx.stroke();
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- HUD and meters ----------

function drawHud(ctx, game) {
  if (game.mode === MODE.TITLE) return;
  ctx.fillStyle = 'rgba(13,38,52,0.72)';
  ctx.beginPath();
  ctx.roundRect(14, 12, 974, 46, 14);
  ctx.fill();
  const quota = quotaForDay(game.day);
  const worth = creelValue(game);
  text(ctx, `Day ${game.day} · ${clockText(game.hour)} · ${game.weather.name}`, 30, 42,
    { size: 18, weight: 800, color: '#ffffff' });
  text(ctx, `🪙 ${game.coins}`, 352, 42, { size: 18, weight: 800, color: '#ffd98a' });
  text(ctx, `🧺 ${game.creel.length} fish · ${worth}c`, 452, 42,
    { size: 18, weight: 800, color: '#ffffff' });
  // Quota progress.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.roundRect(648, 27, 150, 15, 8);
  ctx.fill();
  ctx.fillStyle = worth >= quota ? '#7fd08c' : GOLD;
  ctx.beginPath();
  ctx.roundRect(648, 27, Math.min(150, (worth / quota) * 150), 15, 8);
  ctx.fill();
  text(ctx, `quota ${quota}c`, 806, 42, { size: 15, weight: 700, color: '#dceef4' });
  // Quest line under the bar.
  const q = game.quest;
  const qText = q.done
    ? `✓ Quest done: ${q.text} (+${q.reward}c)`
    : `Quest: ${q.text}  (${formatProgress(q)}/${q.target})  ·  +${q.reward}c`;
  ctx.fillStyle = 'rgba(13,38,52,0.55)';
  ctx.beginPath();
  ctx.roundRect(14, 64, 470, 32, 10);
  ctx.fill();
  text(ctx, qText, 28, 86, { size: 15, weight: 700, color: q.done ? '#a8e8b8' : '#f2e8ce' });
  text(ctx, spotById(game.spot).name, 28, 122,
    { size: 15, weight: 700, color: 'rgba(255,255,255,0.85)' });
}

function formatProgress(q) {
  return q.type === 'heavy' ? q.progress.toFixed(1) : Math.floor(q.progress);
}

function drawChargeMeter(ctx, game) {
  if (game.mode !== MODE.CHARGE) return;
  const power = game.charge.power;
  const x = 404;
  const y = 150;
  const h = 300;
  ctx.fillStyle = 'rgba(13,38,52,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - 16, y - 44, 118, h + 92, 16);
  ctx.fill();
  text(ctx, 'CAST', x + 43, y - 16, { size: 18, weight: 900, color: '#fff', align: 'center' });
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x, y, 30, h, 9);
  ctx.fill();
  // Sweet spot band 78-93.
  ctx.fillStyle = 'rgba(127,208,140,0.75)';
  ctx.fillRect(x, y + h * (1 - 0.93), 30, h * 0.15);
  const fillH = (power / 100) * h;
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#7fd08c');
  grad.addColorStop(0.75, '#ffd166');
  grad.addColorStop(1, '#e84a3c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y + h - fillH, 30, fillH, 9);
  ctx.fill();
  text(ctx, `${Math.round(power)}%`, x + 43, y + h + 32,
    { size: 19, weight: 900, color: '#fff', align: 'center' });
  // Arc preview dots to the landing point.
  let targetX = 392 + (power / 100) * 806 * rodOf(game).cast;
  if (game.weather.id === 'breeze') targetX += 42;
  targetX = Math.min(1242, targetX);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 1; i <= 14; i += 1) {
    const k = i / 15;
    const px = 336 + (targetX - 336) * k;
    const py = 196 + (VIEW.surfaceY - 196) * k - Math.sin(k * Math.PI) * (120 + power * 1.15);
    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = power >= 78 && power <= 93 ? '#7fd08c' : 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(targetX, VIEW.surfaceY + 5, 30, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFightMeters(ctx, game) {
  if (game.mode !== MODE.FIGHT || !game.fight) return;
  const f = game.fight;
  const strength = lineOf(game).strength;
  const x = 472;
  const y = 112;
  const w = 520;
  ctx.fillStyle = 'rgba(13,38,52,0.78)';
  ctx.beginPath();
  ctx.roundRect(x - 20, y - 42, w + 40, 138, 18);
  ctx.fill();
  text(ctx, 'LINE TENSION', x, y - 14, { size: 16, weight: 900, color: '#fff' });
  text(ctx, f.phase === 'telegraph'
    ? `It is about to surge ${f.surgeDir > 0 ? 'RIGHT → lean LEFT (A)' : 'LEFT → lean RIGHT (D)'}!`
    : f.phase === 'surge' ? 'SURGE! Ease off the reel!'
    : game.reeling ? 'Reeling… watch the needle' : 'Hold SPACE / mouse to reel',
  x + w, y - 14, { size: 16, weight: 800, align: 'right',
    color: f.phase === 'calm' ? '#dceef4' : '#ffb59a' });
  // Tension bar with slack / green / danger zones scaled to line strength.
  const scale = (v) => x + (v / (strength * 1.12)) * w;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 26, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(109,183,255,0.65)';
  ctx.fillRect(x, y, scale(16) - x, 26);
  ctx.fillStyle = 'rgba(127,208,140,0.85)';
  ctx.fillRect(scale(34), y, scale(78) - scale(34), 26);
  ctx.fillStyle = 'rgba(232,74,60,0.8)';
  ctx.fillRect(scale(strength * 0.86), y, scale(strength) - scale(strength * 0.86), 26);
  const needleX = scale(Math.min(f.tension, strength * 1.12));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(needleX, y - 7);
  ctx.lineTo(needleX - 8, y - 20);
  ctx.lineTo(needleX + 8, y - 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(needleX - 2.4, y - 4, 4.8, 34);
  text(ctx, 'slack', x + 4, y + 45, { size: 13, weight: 700, color: '#a8d4f0' });
  text(ctx, 'sweet spot', (scale(34) + scale(78)) / 2, y + 45,
    { size: 13, weight: 800, color: '#a8e8b8', align: 'center' });
  text(ctx, 'SNAP!', scale(strength) - 4, y + 45,
    { size: 13, weight: 900, color: '#ffb59a', align: 'right' });
  // Fish stamina and distance.
  text(ctx, 'Fish stamina', x, y + 72, { size: 14, weight: 700, color: '#dceef4' });
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 112, y + 59, 190, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#e8a13c';
  ctx.beginPath();
  ctx.roundRect(x + 112, y + 59, 190 * f.stamina, 14, 7);
  ctx.fill();
  text(ctx, 'Distance', x + 322, y + 72, { size: 14, weight: 700, color: '#dceef4' });
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 396, y + 59, 124, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#6db7ff';
  ctx.beginPath();
  ctx.roundRect(x + 396, y + 59, 124 * Math.min(1, f.dist), 14, 7);
  ctx.fill();
  if (f.slack > 0.25) {
    text(ctx, '⚠ Hook slipping — keep pressure on!', x + w / 2, y + 112,
      { size: 17, weight: 900, color: '#ffd166', align: 'center' });
  }
  if (f.phase === 'telegraph') {
    const ax = f.x + f.surgeDir * 130;
    ctx.fillStyle = '#ffb59a';
    ctx.save();
    ctx.translate(ax, Math.min(f.y, VIEW.surfaceY + 60));
    ctx.scale(f.surgeDir, 1);
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(-6, -17);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-36, -6);
    ctx.lineTo(-36, 6);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-6, 17);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawHint(ctx, game) {
  let hint = '';
  if (game.mode === MODE.AIM) hint = 'Hold SPACE or mouse to charge the cast — land in the green band, near cover.';
  else if (game.mode === MODE.CHARGE) hint = 'Release to cast! Green band = perfect cast.';
  else if (game.mode === MODE.WAIT) hint = 'Watch the bobber. Nibbles are lies — strike on the splash. W/S = hook depth.';
  else if (game.mode === MODE.BITE) hint = 'NOW! Press SPACE or click to set the hook!';
  else if (game.mode === MODE.FIGHT) hint = 'Hold to reel · release on the surge · A/D lean against the run.';
  if (!hint) return;
  ctx.font = '700 17px system-ui, sans-serif';
  const w = ctx.measureText(hint).width + 44;
  ctx.fillStyle = 'rgba(13,38,52,0.66)';
  ctx.beginPath();
  ctx.roundRect((VIEW.width - w) / 2, 600, w, 38, 12);
  ctx.fill();
  text(ctx, hint, VIEW.width / 2, 625, { size: 17, weight: 700, color: '#ffffff', align: 'center' });
}

function drawMessage(ctx, game) {
  if (game.banner && game.time < game.banner.until) {
    ctx.fillStyle = 'rgba(46,110,94,0.94)';
    ctx.beginPath();
    ctx.roundRect(440, 128, 400, 52, 16);
    ctx.fill();
    text(ctx, game.banner.text, 640, 162, { size: 22, weight: 900, color: '#fff', align: 'center' });
  }
  if (game.message.text && game.time < game.message.until
    && ![MODE.TITLE, MODE.SHOP, MODE.LOG].includes(game.mode)) {
    ctx.font = '600 18px system-ui, sans-serif';
    const w = Math.min(1060, ctx.measureText(game.message.text).width + 48);
    ctx.fillStyle = 'rgba(250,246,232,0.95)';
    ctx.beginPath();
    ctx.roundRect((VIEW.width - w) / 2, 552, w, 40, 13);
    ctx.fill();
    ctx.strokeStyle = PAPER_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, game.message.text, VIEW.width / 2, 578,
      { size: 18, weight: 600, color: INK, align: 'center' });
  }
}

// ---------- full screens ----------

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(10,30,44,0.34)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'DAWNWATER', 640, 138, {
    size: 86, weight: 900, color: '#ffffff', align: 'center',
    font: 'Georgia, serif',
  });
  text(ctx, 'A N G L E R', 640, 196, {
    size: 44, weight: 700, color: '#ffd98a', align: 'center', font: 'Georgia, serif',
  });
  text(ctx, 'Cast into still water. Read the bite. Land what the day is worth.',
    640, 240, { size: 21, weight: 600, color: '#eaf4f8', align: 'center' });
  const found = Object.keys(game.log).length;
  text(ctx, `Day ${game.day} · 🪙 ${game.coins} · ${game.totalCaught} fish landed · ${found}/12 species in the log`,
    640, 282, { size: 18, weight: 700, color: '#dceef4', align: 'center' });
  text(ctx, 'Choose your water', 640, 378, { size: 20, weight: 800, color: '#ffffff', align: 'center' });
  text(ctx, 'Hold to cast · strike on the splash · ease off when it surges · sell the creel, upgrade the gear',
    640, 660, { size: 17, weight: 600, color: 'rgba(255,255,255,0.9)', align: 'center' });
}

function wrapText(ctx, str, cx, y, maxWidth, size, color) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, cx, y + i * (size + 5),
    { size, weight: 600, color, align: 'center' }));
  return lines.length;
}

function starsText(stars) { return '★'.repeat(stars) + '☆'.repeat(5 - stars); }

function drawCatchCard(ctx, game) {
  if (game.mode !== MODE.CATCH || !game.lastCatch) return;
  const caught = game.lastCatch;
  const species = speciesById(caught.speciesId);
  ctx.fillStyle = 'rgba(10,30,44,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 300, 96, 680, 478);
  text(ctx, caught.isNew ? '✦ NEW SPECIES! ✦' : 'LANDED!', 640, 146,
    { size: 21, weight: 900, color: ACCENT, align: 'center' });
  text(ctx, species.name, 640, 196, {
    size: 46, weight: 900, color: INK, align: 'center', font: 'Georgia, serif',
  });
  text(ctx, `${RARITY_NAMES[species.rarity]} · ${starsText(caught.stars)}`, 640, 230,
    { size: 20, weight: 800, color: RARITY_COLORS[species.rarity] === '#b8c9c4' ? '#6e857c' : '#b5791e', align: 'center' });
  // The fish, big, in a pool of water.
  const pool = ctx.createLinearGradient(0, 252, 0, 412);
  pool.addColorStop(0, '#4d97b4');
  pool.addColorStop(1, '#1d4e63');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.roundRect(348, 252, 584, 160, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 356; x <= 924; x += 18) {
    const y = 268 + Math.sin(x * 0.05 + game.time * 2.4) * 2.4;
    if (x === 356) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.save();
  ctx.translate(640, 336);
  drawFish(ctx, species, Math.min(360, 150 + caught.length * 2.2), {
    wiggle: 0.85, phase: game.time * 6, glow: species.rarity >= 2 ? 0.8 : 0,
  });
  ctx.restore();
  const stats = [
    [`${caught.weight.toFixed(2)} kg`, 'weight'],
    [`${Math.round(caught.length)} cm`, 'length'],
    [`${caught.value} coins`, 'value'],
    [caught.perfect ? 'Perfect hook' : 'Clean hook', 'the strike'],
  ];
  stats.forEach(([value, label], i) => {
    const x = 392 + i * 166;
    text(ctx, value, x, 458, { size: 23, weight: 900, color: INK, align: 'center' });
    text(ctx, label, x, 482, { size: 14, weight: 600, color: '#7a8a80', align: 'center' });
  });
  text(ctx, `“${species.note}”`, 640, 520,
    { size: 17, weight: 600, color: '#47605a', align: 'center', font: 'Georgia, serif' });
  text(ctx, `Creel: ${game.creel.length} fish worth ${creelValue(game)} coins · quota ${quotaForDay(game.day)}`,
    640, 552, { size: 17, weight: 800, color: '#2e6e5e', align: 'center' });
}

function drawShop(ctx, game) {
  ctx.fillStyle = 'rgba(10,30,44,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 56, 44, 1168, 648);
  text(ctx, 'The Tackle Shop', 92, 102, { size: 38, weight: 900, color: INK, font: 'Georgia, serif' });
  text(ctx, `🪙 ${game.coins} coins`, 1188, 102, { size: 24, weight: 900, color: '#b5791e', align: 'right' });
  // Left: the creel, itemised — what the day was worth.
  text(ctx, `Your creel (${game.creel.length})`, 92, 150, { size: 21, weight: 800, color: INK });
  if (game.creel.length === 0) {
    text(ctx, 'Empty. The water is waiting.', 92, 188, { size: 17, weight: 600, color: '#7a8a80' });
  }
  game.creel.slice(-9).forEach((fish, i) => {
    const species = speciesById(fish.speciesId);
    const y = 186 + i * 38;
    ctx.save();
    ctx.translate(140, y - 8);
    drawFish(ctx, species, 74, { wiggle: 0.4, phase: i * 2 });
    ctx.restore();
    text(ctx, species.name, 196, y, { size: 17, weight: 700, color: INK });
    text(ctx, `${fish.weight.toFixed(2)} kg · ${starsText(fish.stars)}`, 322, y,
      { size: 15, weight: 600, color: '#7a8a80' });
    text(ctx, `${fish.value}c`, 428, y, { size: 17, weight: 900, color: '#b5791e', align: 'right' });
  });
  ctx.strokeStyle = PAPER_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(92, 532);
  ctx.lineTo(416, 532);
  ctx.stroke();
  text(ctx, `Day's worth: ${creelValue(game)} coins`, 92, 622, { size: 18, weight: 800, color: '#2e6e5e' });
  // Right: bait, gear.
  text(ctx, 'Bait', 470, 150, { size: 21, weight: 800, color: INK });
  BAITS.forEach((bait, i) => {
    const y = 150 + i * 62;
    text(ctx, `${bait.name} ×${game.baits[bait.id] || 0}`, 470, y + 24, { size: 18, weight: 800, color: INK });
    text(ctx, bait.blurb, 470, y + 46, { size: 14, weight: 600, color: '#7a8a80' });
  });
  text(ctx, 'Gear', 470, 412, { size: 21, weight: 800, color: INK });
  const gearRows = [
    ['Rod', RODS[game.gear.rod], RODS[game.gear.rod + 1]],
    ['Reel', REELS[game.gear.reel], REELS[game.gear.reel + 1]],
    ['Line', LINES[game.gear.line], LINES[game.gear.line + 1]],
  ];
  gearRows.forEach(([label, current, next], i) => {
    const y = 412 + i * 54;
    text(ctx, `${label}: ${current.name}`, 470, y + 24, { size: 18, weight: 800, color: INK });
    text(ctx, next ? `Next: ${next.name} — ${next.blurb}` : 'The best there is.',
      470, y + 46, { size: 14, weight: 600, color: '#7a8a80' });
  });
  const locked = SPOTS.filter((s) => !game.unlocked.includes(s.id));
  if (locked.length) text(ctx, 'New water', 470, 616, { size: 17, weight: 800, color: INK });
}

function drawLog(ctx, game) {
  ctx.fillStyle = 'rgba(10,30,44,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 56, 44, 1168, 648);
  const found = SPECIES.filter((s) => game.log[s.id]).length;
  text(ctx, 'The Fish Log', 92, 102, { size: 38, weight: 900, color: INK, font: 'Georgia, serif' });
  text(ctx, `${found} of 12 species · ${game.totalCaught} fish landed all-time`,
    1188, 102, { size: 20, weight: 800, color: '#2e6e5e', align: 'right' });
  SPECIES.forEach((species, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 92 + col * 284;
    const y = 128 + row * 158;
    const record = game.log[species.id];
    ctx.fillStyle = record ? 'rgba(232,240,232,0.9)' : 'rgba(210,214,206,0.55)';
    ctx.beginPath();
    ctx.roundRect(x, y, 268, 142, 14);
    ctx.fill();
    ctx.strokeStyle = record ? RARITY_COLORS[species.rarity] : '#b8beb2';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.save();
    ctx.translate(x + 134, y + 47);
    if (record) {
      drawFish(ctx, species, 130, { wiggle: 0.55, phase: i * 1.7, glow: species.rarity >= 3 ? 0.6 : 0 });
    } else {
      drawFish(ctx, species, 130, { wiggle: 0.3, phase: i, silhouette: 'rgba(70,90,96,0.45)' });
    }
    ctx.restore();
    text(ctx, record ? species.name : '???', x + 134, y + 108,
      { size: 19, weight: 900, color: INK, align: 'center' });
    text(ctx, record
      ? `${RARITY_NAMES[species.rarity]} · ×${record.count} · best ${record.best.toFixed(2)} kg`
      : `${RARITY_NAMES[species.rarity]} · ${spotById(species.spots[0]).name} · ${['shallows', 'mid-water', 'deep'][species.depth]}`,
    x + 134, y + 130, { size: 14, weight: 600, color: '#63766c', align: 'center' });
  });
}

function drawDayEnd(ctx, game) {
  if (!game.daySummary) return;
  const s = game.daySummary;
  ctx.fillStyle = 'rgba(10,30,44,0.48)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 110, 600, 520);
  text(ctx, `Day ${s.day} — dusk`, 640, 176,
    { size: 40, weight: 900, color: INK, align: 'center', font: 'Georgia, serif' });
  text(ctx, s.met ? 'The quota is met. The lanterns approve.' : 'Short of the quota — the fish keep their secrets.',
    640, 214, { size: 18, weight: 600, color: '#47605a', align: 'center' });
  const rows = [
    ['Casts made', `${s.casts}`],
    ['Fish landed', `${s.caught}`],
    ['Creel worth', `${s.worth} coins`],
    ['Day quota', `${s.quota} coins ${s.met ? '✓' : ''}`],
    ['Quota bonus', s.met ? `+${s.bonus} coins` : '—'],
    ['Quest', `${s.questText} ${s.questDone ? '✓' : ''}`],
    ['Coins in pocket', `${game.coins}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 268 + i * 40;
    text(ctx, label, 430, y, { size: 19, weight: 600, color: '#63766c' });
    text(ctx, value, 850, y, { size: 19, weight: 900, color: INK, align: 'right' });
  });
}

function drawHelp(ctx, game) {
  ctx.fillStyle = 'rgba(10,30,44,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 66, 700, 590);
  text(ctx, 'How to fish Dawnwater', 640, 128,
    { size: 34, weight: 900, color: INK, align: 'center', font: 'Georgia, serif' });
  const lines = [
    ['1 · Cast', 'Hold SPACE or mouse to charge, release to cast. Green band = perfect cast. Land near cover (log, reeds, rocks) for bigger fish. W/S adjusts hook depth while you wait.'],
    ['2 · Read the bite', 'Small dips are nibbles — lies. Striking then spooks the fish. On the splash and the red !, press at once; the first heartbeat is a perfect hook.'],
    ['3 · The fight', 'Hold to reel, keep the needle out of the red. An arrow telegraphs the surge: release and lean the other way with A/D. Slack slips the hook; red snaps the line.'],
    ['4 · The day', 'Each cast takes about an hour. Meet the quota by dusk, finish the quest, sell the creel, upgrade gear and open new water. Species favour spots, depths, baits and hours.'],
    ['Keys', 'SPACE/click cast, strike, reel · A/D lean · W/S hook depth · 1–4 bait · B shop · L log · M mute'],
  ];
  let y = 170;
  for (const [head, body] of lines) {
    text(ctx, head, 340, y, { size: 20, weight: 900, color: ACCENT });
    y += 8;
    y += wrapText(ctx, body, 640, y + 18, 590, 16.5, INK) * 22 + 26;
  }
}

export function drawGame(ctx, game) {
  drawBackdrop(ctx, game);
  drawAmbientFish(ctx, game);
  drawPendingFish(ctx, game);
  const fightMouth = drawFightFish(ctx, game);
  drawPierAndAngler(ctx, game);
  drawLineAndBobber(ctx, game, fightMouth);
  drawSurface(ctx, game);
  drawParticles(ctx, game);
  drawWeather(ctx, game);

  if (game.mode === MODE.TITLE) drawTitle(ctx, game);
  else {
    drawHud(ctx, game);
    drawChargeMeter(ctx, game);
    drawFightMeters(ctx, game);
    drawHint(ctx, game);
    drawMessage(ctx, game);
  }
  if (game.mode === MODE.CATCH) drawCatchCard(ctx, game);
  if (game.mode === MODE.SHOP) drawShop(ctx, game);
  if (game.mode === MODE.LOG) drawLog(ctx, game);
  if (game.mode === MODE.DAYEND) drawDayEnd(ctx, game);
  if (game.helpOpen) drawHelp(ctx, game);
  for (const b of buttonsFor(game)) drawButton(ctx, b, game);
  if (game.mode === MODE.TITLE && !game.helpOpen) {
    SPOTS.forEach((spot, i) => {
      const unlocked = game.unlocked.includes(spot.id);
      ctx.save();
      ctx.globalAlpha = unlocked ? 1 : 0.75;
      wrapText(ctx, spot.blurb, 196 + i * 304 + 142, 484, 256, 15,
        unlocked && game.spot === spot.id ? '#e6f4ec' : '#47605a');
      ctx.restore();
    });
  }
}
