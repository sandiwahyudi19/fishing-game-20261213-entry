// Painting fish: one parametric painter that gives every species its own
// silhouette, tail, fins and markings from the tables in data.js. A fish is
// drawn facing right, centred on the origin, `length` pixels nose to tail.
// `wiggle` bends the body as it swims; `glow` adds the lantern light that
// koi, moonfish and the dawnfish carry at dusk.

function bodyProfile(shape) {
  // Half-height of the body as a fraction of length, nose (0) to tail (1).
  switch (shape) {
    case 'deep': return [0.02, 0.16, 0.24, 0.26, 0.22, 0.13, 0.05];
    case 'round': return [0.03, 0.15, 0.21, 0.23, 0.2, 0.12, 0.05];
    case 'pike': return [0.015, 0.05, 0.09, 0.11, 0.1, 0.07, 0.035];
    case 'eel': return [0.02, 0.045, 0.055, 0.055, 0.05, 0.04, 0.02];
    case 'catfish': return [0.05, 0.14, 0.17, 0.16, 0.12, 0.07, 0.03];
    case 'sturgeon': return [0.02, 0.09, 0.13, 0.14, 0.12, 0.08, 0.04];
    default: return [0.02, 0.1, 0.15, 0.16, 0.14, 0.09, 0.04]; // slim
  }
}

function spinePoint(t, length, wiggle, phase) {
  const x = (0.5 - t) * length;
  const bend = Math.sin(phase + t * 4.2) * wiggle * length * 0.055 * t;
  return { x, y: bend };
}

function traceBody(ctx, species, length, wiggle, phase) {
  const profile = bodyProfile(species.shape);
  const steps = 24;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const p = spinePoint(t, length, wiggle, phase);
    const idx = t * (profile.length - 1);
    const lo = Math.floor(idx);
    const frac = idx - lo;
    const half = (profile[lo] * (1 - frac) + profile[Math.min(lo + 1, profile.length - 1)] * frac) * length;
    if (i === 0) ctx.moveTo(p.x, p.y - half);
    else ctx.lineTo(p.x, p.y - half);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const t = i / steps;
    const p = spinePoint(t, length, wiggle, phase);
    const idx = t * (profile.length - 1);
    const lo = Math.floor(idx);
    const frac = idx - lo;
    const half = (profile[lo] * (1 - frac) + profile[Math.min(lo + 1, profile.length - 1)] * frac) * length;
    ctx.lineTo(p.x, p.y + half);
  }
  ctx.closePath();
}

function drawTail(ctx, species, length, wiggle, phase) {
  const base = spinePoint(1, length, wiggle, phase);
  const sway = Math.sin(phase + 4.2) * wiggle * length * 0.1;
  const long = species.shape === 'eel' ? 0.1 : 0.24;
  const tall = species.shape === 'deep' ? 0.3 : species.shape === 'eel' ? 0.1 : 0.24;
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(base.x + length * 0.02, base.y);
  ctx.quadraticCurveTo(base.x - length * long * 0.7, base.y - length * tall + sway,
    base.x - length * long, base.y - length * tall * 0.92 + sway);
  ctx.quadraticCurveTo(base.x - length * long * 0.55, base.y + sway * 0.5,
    base.x - length * long, base.y + length * tall * 0.92 + sway);
  ctx.quadraticCurveTo(base.x - length * long * 0.7, base.y + length * tall + sway,
    base.x + length * 0.02, base.y);
  ctx.fill();
}

function drawFins(ctx, species, length, wiggle, phase) {
  ctx.fillStyle = species.fin;
  // Dorsal fin along the back.
  const back = spinePoint(0.42, length, wiggle, phase);
  const profile = bodyProfile(species.shape);
  const half = profile[3] * length;
  ctx.beginPath();
  ctx.moveTo(back.x + length * 0.16, back.y - half * 0.92);
  ctx.quadraticCurveTo(back.x, back.y - half - length * 0.13, back.x - length * 0.2, back.y - half * 0.8);
  ctx.quadraticCurveTo(back.x, back.y - half * 0.72, back.x + length * 0.16, back.y - half * 0.92);
  ctx.fill();
  // Pectoral fin, paddling.
  const chest = spinePoint(0.24, length, wiggle, phase);
  const paddle = Math.sin(phase * 2.2) * 0.35;
  ctx.save();
  ctx.translate(chest.x, chest.y + half * 0.35);
  ctx.rotate(0.7 + paddle);
  ctx.beginPath();
  ctx.ellipse(-length * 0.07, 0, length * 0.09, length * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPattern(ctx, species, length, wiggle, phase) {
  ctx.save();
  traceBody(ctx, species, length, wiggle, phase);
  ctx.clip();
  ctx.fillStyle = species.mark;
  const kind = species.pattern;
  if (kind === 'stripes') {
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i += 1) {
      const p = spinePoint(0.22 + i * 0.15, length, wiggle, phase);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(0.25);
      ctx.fillRect(-length * 0.028, -length * 0.3, length * 0.056, length * 0.6);
      ctx.restore();
    }
  } else if (kind === 'spots' || kind === 'speckle') {
    const count = kind === 'spots' ? 16 : 34;
    const size = kind === 'spots' ? 0.032 : 0.016;
    ctx.globalAlpha = kind === 'spots' ? 0.75 : 0.5;
    for (let i = 0; i < count; i += 1) {
      const t = 0.12 + ((i * 0.618) % 0.8);
      const p = spinePoint(t, length, wiggle, phase);
      const off = Math.sin(i * 12.9898) * length * 0.11;
      ctx.beginPath();
      ctx.arc(p.x, p.y + off, length * size * (0.7 + ((i * 7) % 5) / 8), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'scales') {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = species.mark;
    ctx.lineWidth = Math.max(1, length * 0.012);
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        const p = spinePoint(0.18 + col * 0.11, length, wiggle, phase);
        ctx.beginPath();
        ctx.arc(p.x, p.y - length * 0.12 + row * length * 0.08, length * 0.055, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  } else if (kind === 'patches') {
    ctx.globalAlpha = 0.9;
    const blobs = [[0.2, -0.05, 0.11], [0.42, 0.06, 0.14], [0.62, -0.07, 0.1], [0.8, 0.03, 0.08]];
    for (const [t, off, r] of blobs) {
      const p = spinePoint(t, length, wiggle, phase);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + off * length, r * length, r * length * 0.72, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'plates') {
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 6; i += 1) {
      const p = spinePoint(0.2 + i * 0.13, length, wiggle, phase);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - length * 0.13);
      ctx.lineTo(p.x + length * 0.045, p.y);
      ctx.lineTo(p.x, p.y + length * 0.13);
      ctx.lineTo(p.x - length * 0.045, p.y);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawHead(ctx, species, length, wiggle, phase) {
  const nose = spinePoint(0.02, length, wiggle, phase);
  const eye = spinePoint(0.13, length, wiggle, phase);
  // Gill curve.
  ctx.strokeStyle = species.mark;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = Math.max(1, length * 0.014);
  ctx.beginPath();
  ctx.arc(eye.x - length * 0.02, eye.y, length * 0.13, -0.9, 0.9);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Eye with a highlight.
  ctx.fillStyle = '#17222b';
  ctx.beginPath();
  ctx.arc(eye.x, eye.y - length * 0.045, Math.max(1.6, length * 0.028), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eye.x + length * 0.01, eye.y - length * 0.058, Math.max(0.8, length * 0.011), 0, Math.PI * 2);
  ctx.fill();
  // Mouth; pike get a longer jaw and teeth.
  ctx.strokeStyle = '#17222b';
  ctx.lineWidth = Math.max(1, length * 0.012);
  ctx.beginPath();
  if (species.shape === 'pike') {
    ctx.moveTo(nose.x + length * 0.01, nose.y + length * 0.01);
    ctx.lineTo(nose.x - length * 0.16, nose.y + length * 0.035);
    ctx.stroke();
    ctx.fillStyle = '#f4f6e8';
    for (let i = 0; i < 5; i += 1) {
      const tx = nose.x - i * length * 0.03;
      ctx.beginPath();
      ctx.moveTo(tx, nose.y + length * 0.015);
      ctx.lineTo(tx - length * 0.012, nose.y + length * 0.045);
      ctx.lineTo(tx - length * 0.024, nose.y + length * 0.015);
      ctx.fill();
    }
  } else {
    ctx.arc(nose.x - length * 0.015, nose.y + length * 0.02, length * 0.035, -0.4, 1.1);
    ctx.stroke();
  }
  // Catfish whiskers sweep back from the mouth.
  if (species.shape === 'catfish') {
    ctx.strokeStyle = species.belly;
    ctx.lineWidth = Math.max(1, length * 0.011);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(nose.x - length * 0.01, nose.y + side * length * 0.03);
        ctx.quadraticCurveTo(
          nose.x - length * 0.16, nose.y + side * length * (0.1 + i * 0.06),
          nose.x - length * 0.3, nose.y + side * length * (0.06 + i * 0.1));
        ctx.stroke();
      }
    }
  }
}

/**
 * Draw one fish. Options: wiggle 0..1.6, phase (swim clock), alpha,
 * silhouette (flat dark shape for shadows and the log's unknowns),
 * glow 0..1 (dusk lantern light), flip (face left).
 */
export function drawFish(ctx, species, length, opts = {}) {
  const wiggle = opts.wiggle ?? 0.7;
  const phase = opts.phase ?? 0;
  ctx.save();
  if (opts.flip) ctx.scale(-1, 1);
  ctx.globalAlpha = opts.alpha ?? 1;
  if (opts.glow) {
    const halo = ctx.createRadialGradient(0, 0, length * 0.1, 0, 0, length * 0.85);
    halo.addColorStop(0, `rgba(255, 190, 90, ${0.4 * opts.glow})`);
    halo.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-length, -length * 0.7, length * 2, length * 1.4);
  }
  if (opts.silhouette) {
    ctx.fillStyle = opts.silhouette;
    drawTail(ctx, { ...species, fin: opts.silhouette }, length, wiggle, phase);
    traceBody(ctx, species, length, wiggle, phase);
    ctx.fill();
    ctx.restore();
    return;
  }
  drawTail(ctx, species, length, wiggle, phase);
  const grad = ctx.createLinearGradient(0, -length * 0.26, 0, length * 0.26);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.55, species.body);
  grad.addColorStop(1, species.belly);
  traceBody(ctx, species, length, wiggle, phase);
  ctx.fillStyle = grad;
  ctx.fill();
  drawPattern(ctx, species, length, wiggle, phase);
  drawFins(ctx, species, length, wiggle, phase);
  // A soft sheen along the flank.
  ctx.save();
  traceBody(ctx, species, length, wiggle, phase);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(length * 0.05, -length * 0.1, length * 0.34, length * 0.07, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawHead(ctx, species, length, wiggle, phase);
  ctx.restore();
}
