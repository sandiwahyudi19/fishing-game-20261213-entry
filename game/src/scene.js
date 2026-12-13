// Painting the place: sky that turns with the hour, three distinct spots
// (willow pond, reed channel, lantern cove), the water above and below the
// surface, the pier, and the angler whose rod bends with the line's tension.

import { SKY_KEYS, VIEW, DEPTH_Y } from './data.js';
import { MODE, structureX } from './state.js';

function hexRgb(color) {
  if (color.startsWith('rgb')) return color.match(/\d+/g).map(Number);
  return [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
}
function blend(a, b, k) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const mixed = ca.map((v, i) => Math.round(v + (cb[i] - v) * k));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

export function paletteAt(hour) {
  const keys = SKY_KEYS;
  if (hour <= keys[0].hour) return keys[0];
  for (let i = 1; i < keys.length; i += 1) {
    if (hour <= keys[i].hour) {
      const a = keys[i - 1];
      const b = keys[i];
      const k = (hour - a.hour) / (b.hour - a.hour);
      const out = { hour };
      for (const field of ['top', 'mid', 'low', 'sun', 'waterTop', 'waterDeep', 'hill']) {
        out[field] = blend(a[field], b[field], k);
      }
      return out;
    }
  }
  return keys[keys.length - 1];
}

function seeded(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawSky(ctx, game) {
  const pal = paletteAt(game.hour);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.surfaceY);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.62, pal.mid);
  grad.addColorStop(1, pal.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.surfaceY + 2);

  // Sun or moon riding its arc across the day.
  const dayK = Math.max(0, Math.min(1, (game.hour - 5.6) / 15));
  const sunX = 180 + dayK * 920;
  const sunY = VIEW.surfaceY - 26 - Math.sin(dayK * Math.PI) * 196;
  const night = game.hour > 19.4;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  halo.addColorStop(0, night ? 'rgba(210,220,255,0.5)' : 'rgba(255,220,150,0.55)');
  halo.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, night ? 24 : 34, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = pal.top;
    ctx.beginPath();
    ctx.arc(sunX + 13, sunY - 7, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i += 1) {
      const sx = seeded(i) * VIEW.width;
      const sy = seeded(i + 90) * 210;
      const tw = 0.5 + 0.5 * Math.sin(game.time * 2 + i);
      ctx.globalAlpha = 0.35 + tw * 0.6;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Drifting clouds, darker when rain is coming.
  const cloudAlpha = game.weather.id === 'rain' ? 0.75 : 0.5;
  ctx.fillStyle = game.weather.id === 'rain' ? 'rgba(70,84,104,0.85)' : 'rgba(255,252,246,0.9)';
  for (let i = 0; i < 7; i += 1) {
    const speed = game.weather.id === 'breeze' ? 16 : 6;
    const cx = ((seeded(i + 7) * 1400 + game.time * speed) % 1500) - 110;
    const cy = 34 + seeded(i + 21) * 108;
    const s = 0.7 + seeded(i + 33) * 0.9;
    ctx.globalAlpha = cloudAlpha;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -14, 24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * s, cy + oy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return pal;
}

function drawHills(ctx, game, pal) {
  ctx.fillStyle = pal.hill;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.surfaceY);
  for (let x = 0; x <= VIEW.width; x += 40) {
    ctx.lineTo(x, VIEW.surfaceY - 66 - Math.sin(x * 0.006 + 2) * 34 - seeded(x) * 10);
  }
  ctx.lineTo(VIEW.width, VIEW.surfaceY);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.surfaceY);
  for (let x = 0; x <= VIEW.width; x += 40) {
    ctx.lineTo(x, VIEW.surfaceY - 26 - Math.sin(x * 0.009 + 5) * 20);
  }
  ctx.lineTo(VIEW.width, VIEW.surfaceY);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Tree line silhouettes, willows at the pond, pines at the cove.
  ctx.fillStyle = pal.hill;
  for (let i = 0; i < 26; i += 1) {
    const x = 330 + i * 38 + seeded(i + 50) * 16;
    const base = VIEW.surfaceY - 18 - Math.sin(x * 0.009 + 5) * 20;
    const h = 34 + seeded(i + 60) * 42;
    if (game.spot === 'pond') {
      ctx.fillRect(x - 2, base - h * 0.5, 4, h * 0.5);
      ctx.beginPath();
      ctx.ellipse(x, base - h * 0.72, 21, h * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, base - h);
      ctx.lineTo(x - 13, base);
      ctx.lineTo(x + 13, base);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawSpotDressing(ctx, game, pal) {
  const dusk = game.hour > 17.2;
  if (game.spot === 'pond') {
    // A great willow leaning over the pier, curtain of leaves swaying.
    ctx.strokeStyle = '#4a3a28';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(26, VIEW.surfaceY);
    ctx.quadraticCurveTo(52, 168, 128, 92);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(96, 128);
    ctx.quadraticCurveTo(190, 74, 300, 84);
    ctx.stroke();
    ctx.strokeStyle = dusk ? 'rgba(52,84,58,0.9)' : 'rgba(84,140,84,0.85)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 46; i += 1) {
      const x = 44 + seeded(i + 200) * 300;
      const top = 66 + seeded(i + 240) * 60;
      const sway = Math.sin(game.time * 0.9 + i) * 7;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.quadraticCurveTo(x + sway, top + 90, x + sway * 1.7, top + 150 + seeded(i + 280) * 60);
      ctx.stroke();
    }
  } else if (game.spot === 'channel') {
    // Reed beds along the far bank.
    for (let i = 0; i < 90; i += 1) {
      const x = 420 + seeded(i + 300) * 850;
      const h = 44 + seeded(i + 340) * 66;
      const sway = Math.sin(game.time * 1.3 + i * 0.7) * 5;
      ctx.strokeStyle = dusk ? 'rgba(58,92,64,0.95)' : 'rgba(92,150,86,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, VIEW.surfaceY + 6);
      ctx.quadraticCurveTo(x + sway, VIEW.surfaceY - h * 0.6, x + sway * 1.8, VIEW.surfaceY - h);
      ctx.stroke();
      if (i % 6 === 0) {
        ctx.fillStyle = '#7a5a34';
        ctx.beginPath();
        ctx.ellipse(x + sway * 1.8, VIEW.surfaceY - h - 7, 4, 13, sway * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // Lantern posts along the cove, lit as the light fails.
    for (let i = 0; i < 5; i += 1) {
      const x = 470 + i * 185;
      const base = VIEW.surfaceY - 8;
      ctx.fillStyle = '#3a2e22';
      ctx.fillRect(x - 3, base - 96, 6, 96);
      ctx.fillRect(x - 3, base - 96, 30, 5);
      const lit = game.hour > 16.8;
      if (lit) {
        const glow = ctx.createRadialGradient(x + 24, base - 76, 4, x + 24, base - 76, 74);
        glow.addColorStop(0, 'rgba(255,196,96,0.75)');
        glow.addColorStop(1, 'rgba(255,196,96,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 56, base - 156, 160, 160);
      }
      ctx.fillStyle = lit ? '#ffd98a' : '#e8ddc4';
      ctx.beginPath();
      ctx.ellipse(x + 24, base - 76, 11, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a5a2e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 24, base - 91);
      ctx.lineTo(x + 24, base - 61);
      ctx.stroke();
    }
  }
}

export function drawWater(ctx, game, pal) {
  const grad = ctx.createLinearGradient(0, VIEW.surfaceY, 0, VIEW.height);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(0.45, blend(pal.waterTop, pal.waterDeep, 0.55));
  grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, VIEW.surfaceY, VIEW.width, VIEW.height - VIEW.surfaceY);

  // Sun glitter path on the surface.
  const dayK = Math.max(0, Math.min(1, (game.hour - 5.6) / 15));
  const sunX = 180 + dayK * 920;
  ctx.fillStyle = 'rgba(255,236,190,0.16)';
  for (let i = 0; i < 26; i += 1) {
    const y = VIEW.surfaceY + 8 + i * 7;
    const w = 26 + i * 7 + Math.sin(game.time * 2 + i * 1.7) * 18;
    ctx.fillRect(sunX - w / 2 + Math.sin(i * 3.1 + game.time) * 12, y, w, 3);
  }

  // Light rays slanting into the depths.
  ctx.fillStyle = 'rgba(190,230,250,0.07)';
  for (let i = 0; i < 6; i += 1) {
    const x = 420 + i * 150 + Math.sin(game.time * 0.4 + i) * 16;
    ctx.beginPath();
    ctx.moveTo(x, VIEW.surfaceY);
    ctx.lineTo(x + 54, VIEW.surfaceY);
    ctx.lineTo(x + 150, VIEW.height);
    ctx.lineTo(x + 30, VIEW.height);
    ctx.closePath();
    ctx.fill();
  }

  // The bed: sand, stones, weed, and the spot's fish-holding structure.
  ctx.fillStyle = 'rgba(24,44,52,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let x = 0; x <= VIEW.width; x += 40) {
    ctx.lineTo(x, VIEW.height - 26 - Math.sin(x * 0.008 + 1) * 14 - seeded(x + 9) * 8);
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 34; i += 1) {
    const x = 350 + seeded(i + 400) * 920;
    const sway = Math.sin(game.time * 1.1 + i) * 8;
    ctx.strokeStyle = 'rgba(64,150,110,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, VIEW.height - 18);
    ctx.quadraticCurveTo(x + sway, VIEW.height - 70, x + sway * 1.8, VIEW.height - 104 - seeded(i + 430) * 70);
    ctx.stroke();
  }
  const sx = structureX(game);
  if (game.spot === 'pond') {
    ctx.fillStyle = '#4c3a26';
    ctx.save();
    ctx.translate(sx, VIEW.height - 64);
    ctx.rotate(-0.06);
    ctx.fillRect(-104, -13, 208, 26);
    ctx.fillStyle = '#6a5136';
    ctx.beginPath();
    ctx.ellipse(-104, 0, 13, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4c3a26';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(30, -8);
    ctx.lineTo(74, -52);
    ctx.moveTo(-40, -8);
    ctx.lineTo(-72, -44);
    ctx.stroke();
    ctx.restore();
  } else if (game.spot === 'channel') {
    for (let i = 0; i < 22; i += 1) {
      const x = sx - 80 + seeded(i + 470) * 160;
      const sway = Math.sin(game.time * 1.2 + i) * 9;
      ctx.strokeStyle = 'rgba(80,160,96,0.8)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, VIEW.height - 30);
      ctx.quadraticCurveTo(x + sway, 520, x + sway * 1.6, VIEW.surfaceY + 26);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#33424e';
    for (const [ox, oy, r] of [[-70, -30, 52], [0, -52, 68], [74, -26, 46], [18, -96, 38]]) {
      ctx.beginPath();
      ctx.ellipse(sx + ox, VIEW.height + oy, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,210,130,0.25)';
    ctx.beginPath();
    ctx.ellipse(sx + 18, VIEW.height - 118, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Depth zone labels along the right edge, faint.
  ctx.fillStyle = 'rgba(230,246,252,0.4)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const labels = ['SHALLOWS', 'MID-WATER', 'DEEP'];
  DEPTH_Y.forEach((y, i) => ctx.fillText(labels[i], VIEW.width - 14, y + 4));
  ctx.textAlign = 'left';
}

export function drawSurface(ctx, game) {
  ctx.strokeStyle = 'rgba(240,252,255,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= VIEW.width; x += 16) {
    const y = VIEW.surfaceY + Math.sin(x * 0.045 + game.time * 2.2) * 2.2;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,238,250,0.28)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 3; row += 1) {
    ctx.beginPath();
    for (let x = 330; x <= VIEW.width; x += 22) {
      const y = VIEW.surfaceY + 14 + row * 15 + Math.sin(x * 0.05 + game.time * 1.7 + row * 2) * 2;
      if (x === 330) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Ripples where things have touched the water.
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(235,250,255,${Math.max(0, 0.65 * (1 - r.r / r.max))})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function rodTip(game) {
  const hand = { x: 272, y: 232 };
  if (game.mode === MODE.CHARGE) {
    const pull = game.charge.power / 100;
    return { hand, tip: { x: 356 - pull * 86, y: 138 + pull * 66 }, bend: -pull };
  }
  if (game.mode === MODE.FIGHT && game.fight) {
    const bend = Math.min(1.25, game.fight.tension / 92);
    return {
      hand,
      tip: { x: 366 + bend * 58 + game.lean * 26, y: 142 + bend * 74 },
      bend,
    };
  }
  if (game.mode === MODE.BITE) return { hand, tip: { x: 372, y: 168 }, bend: 0.42 };
  const sway = Math.sin(game.time * 1.4) * 3;
  return { hand, tip: { x: 358, y: 146 + sway }, bend: 0.08 };
}

export function drawPierAndAngler(ctx, game) {
  // Pier deck and posts.
  ctx.fillStyle = '#6e4f30';
  ctx.fillRect(0, VIEW.surfaceY - 14, VIEW.pierEndX + 26, 16);
  ctx.fillStyle = '#86643c';
  for (let x = 4; x < VIEW.pierEndX + 20; x += 42) ctx.fillRect(x, VIEW.surfaceY - 14, 36, 5);
  ctx.fillStyle = '#54391f';
  for (const x of [36, 150, 264, 326]) ctx.fillRect(x, VIEW.surfaceY, 15, 190);
  ctx.fillStyle = 'rgba(30,60,74,0.5)';
  for (const x of [36, 150, 264, 326]) ctx.fillRect(x, VIEW.surfaceY + 60, 15, 130);
  // Tackle box and creel basket on the deck.
  ctx.fillStyle = '#b84a3c';
  ctx.fillRect(96, VIEW.surfaceY - 44, 62, 30);
  ctx.fillStyle = '#93382c';
  ctx.fillRect(96, VIEW.surfaceY - 44, 62, 9);
  ctx.strokeStyle = '#6e2a20';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(127, VIEW.surfaceY - 44, 17, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#a87c46';
  ctx.beginPath();
  ctx.moveTo(176, VIEW.surfaceY - 14);
  ctx.lineTo(184, VIEW.surfaceY - 46);
  ctx.lineTo(226, VIEW.surfaceY - 46);
  ctx.lineTo(234, VIEW.surfaceY - 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7d5a2e';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(180 + i * 3, VIEW.surfaceY - 22 - i * 7);
    ctx.lineTo(230 - i * 3, VIEW.surfaceY - 22 - i * 7);
    ctx.stroke();
  }
  // A lantern on the pier post, lit at dusk.
  if (game.hour > 16.8) {
    const glow = ctx.createRadialGradient(322, VIEW.surfaceY - 66, 4, 322, VIEW.surfaceY - 66, 86);
    glow.addColorStop(0, 'rgba(255,198,100,0.7)');
    glow.addColorStop(1, 'rgba(255,198,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(232, VIEW.surfaceY - 156, 180, 180);
  }
  ctx.fillStyle = '#3a2e22';
  ctx.fillRect(318, VIEW.surfaceY - 88, 7, 74);
  ctx.fillStyle = game.hour > 16.8 ? '#ffd98a' : '#e8ddc4';
  ctx.beginPath();
  ctx.ellipse(322, VIEW.surfaceY - 66, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawAngler(ctx, game);
}

function drawAngler(ctx, game) {
  const deckY = VIEW.surfaceY - 14;
  const lean = game.mode === MODE.FIGHT ? game.lean * 7 : 0;
  const bob = Math.sin(game.time * 1.8) * 1.6;
  const hip = { x: 238 + lean, y: deckY - 62 + bob };
  const shoulder = { x: 246 + lean * 1.6, y: deckY - 112 + bob };
  // Legs and boots.
  ctx.strokeStyle = '#3d4a5c';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(228, deckY - 4);
  ctx.moveTo(hip.x + 6, hip.y);
  ctx.lineTo(262, deckY - 4);
  ctx.stroke();
  ctx.fillStyle = '#2c2c30';
  ctx.fillRect(214, deckY - 9, 26, 9);
  ctx.fillRect(252, deckY - 9, 28, 9);
  // Torso: shirt and fishing vest with pockets.
  ctx.strokeStyle = '#c95f3d';
  ctx.lineWidth = 27;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(shoulder.x, shoulder.y);
  ctx.stroke();
  ctx.strokeStyle = '#5c7350';
  ctx.lineWidth = 29;
  ctx.beginPath();
  ctx.moveTo(hip.x + 2, hip.y - 6);
  ctx.lineTo(shoulder.x + 2, shoulder.y + 12);
  ctx.stroke();
  ctx.fillStyle = '#4a5f40';
  ctx.fillRect(shoulder.x + 4, shoulder.y + 26, 15, 13);
  ctx.fillRect(shoulder.x + 2, shoulder.y + 46, 15, 13);
  // Head, hair, wide hat.
  const head = { x: shoulder.x + 4, y: shoulder.y - 22 };
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath();
  ctx.arc(head.x, head.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.arc(head.x - 3, head.y - 3, 14, Math.PI * 0.85, Math.PI * 1.95);
  ctx.fill();
  ctx.fillStyle = '#d8b96a';
  ctx.beginPath();
  ctx.ellipse(head.x + 2, head.y - 10, 27, 7, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(head.x + 1, head.y - 15, 15, 10, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#b84a3c';
  ctx.fillRect(head.x - 14, head.y - 14, 30, 5);
  // Eye looking out at the water.
  ctx.fillStyle = '#24303a';
  ctx.beginPath();
  ctx.arc(head.x + 9, head.y + 1, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Arms to the rod handle, then the rod itself, bent by the fight.
  const { hand, tip, bend } = rodTip(game);
  ctx.strokeStyle = '#c95f3d';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(shoulder.x + 4, shoulder.y + 8);
  ctx.quadraticCurveTo(268, deckY - 84, hand.x, hand.y);
  ctx.stroke();
  ctx.strokeStyle = '#e8b08a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y + 16);
  ctx.quadraticCurveTo(254, deckY - 62, hand.x - 22, hand.y + 16);
  ctx.stroke();
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 6.5, 0, Math.PI * 2);
  ctx.arc(hand.x - 22, hand.y + 16, 6, 0, Math.PI * 2);
  ctx.fill();

  const butt = { x: hand.x - 34, y: hand.y + 24 };
  const ctrl = {
    x: hand.x + (tip.x - hand.x) * 0.55,
    y: hand.y + (tip.y - hand.y) * 0.55 - 26 + bend * 44,
  };
  ctx.strokeStyle = '#7a4a26';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(butt.x, butt.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();
  ctx.strokeStyle = '#5c4630';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(hand.x, hand.y);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.stroke();
  // Reel under the handle.
  ctx.fillStyle = '#8a94a2';
  ctx.beginPath();
  ctx.arc(hand.x - 8, hand.y + 17, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5c6672';
  ctx.beginPath();
  ctx.arc(hand.x - 8, hand.y + 17, 5.5, 0, Math.PI * 2);
  ctx.fill();
  if (game.reeling) {
    const a = game.time * 22;
    ctx.strokeStyle = '#39424c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hand.x - 8, hand.y + 17);
    ctx.lineTo(hand.x - 8 + Math.cos(a) * 15, hand.y + 17 + Math.sin(a) * 15);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

export function drawWeather(ctx, game) {
  if (game.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(205,232,248,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 110; i += 1) {
      const x = (seeded(i + 600) * 1400 + game.time * 130) % 1340 - 30;
      const y = (seeded(i + 700) * 720 + game.time * 640) % 720;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
    if (Math.sin(game.time * 7.3) > 0.86) {
      ctx.fillStyle = 'rgba(235,244,255,0.1)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  } else if (game.weather.id === 'breeze') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const x = (seeded(i + 800) * 1400 + game.time * 190) % 1400 - 60;
      const y = 60 + seeded(i + 850) * 210;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 34, y - 7, x + 72, y);
      ctx.stroke();
    }
  }
  // Fireflies once the light goes.
  if (game.hour > 17.6) {
    for (let i = 0; i < 26; i += 1) {
      const x = 360 + seeded(i + 900) * 880 + Math.sin(game.time * 0.7 + i * 2.1) * 26;
      const y = 190 + seeded(i + 950) * 130 + Math.cos(game.time * 0.9 + i) * 16;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(game.time * 1.6 + i * 1.7));
      ctx.fillStyle = `rgba(255,224,130,${pulse * 0.9})`;
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawBackdrop(ctx, game) {
  const pal = drawSky(ctx, game);
  drawHills(ctx, game, pal);
  drawSpotDressing(ctx, game, pal);
  drawWater(ctx, game, pal);
  return pal;
}
