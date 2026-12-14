// Everything you see: a flat-colour canvas board, the highlights that show reach, and the units themselves.

import { TILE, COLS, ROWS, PALETTE } from './config.js';

const asKey = (x, y) => `${x},${y}`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGround(ctx, game) {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const rubble = game.map[y][x] === '#';
      ctx.fillStyle = rubble ? PALETTE.rubble : (x + y) % 2 === 0 ? PALETTE.groundA : PALETTE.groundB;
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      if (rubble) {
        ctx.fillStyle = PALETTE.rubbleRim;
        roundRect(ctx, x * TILE + 10, y * TILE + 12, TILE - 20, TILE - 24, 8);
        ctx.fill();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        roundRect(ctx, x * TILE + 18, y * TILE + 24, TILE - 40, TILE - 48, 6);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1;
  for (let x = 1; x < COLS; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x * TILE + 0.5, 0);
    ctx.lineTo(x * TILE + 0.5, ROWS * TILE);
    ctx.stroke();
  }
  for (let y = 1; y < ROWS; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * TILE + 0.5);
    ctx.lineTo(COLS * TILE, y * TILE + 0.5);
    ctx.stroke();
  }
}

function drawReach(ctx, reachable, hoverPath) {
  if (!reachable) return;
  for (const node of reachable.values()) {
    if (node.steps === 0) continue;
    const x = node.x * TILE;
    const y = node.y * TILE;
    ctx.fillStyle = PALETTE.moveTile;
    ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = PALETTE.moveRim;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 3.5, y + 3.5, TILE - 7, TILE - 7);
  }
  if (hoverPath && hoverPath.length > 0) {
    ctx.fillStyle = PALETTE.pathDot;
    for (const step of hoverPath) {
      ctx.beginPath();
      ctx.arc(step.x * TILE + TILE / 2, step.y * TILE + TILE / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTargetRings(ctx, targets, time) {
  if (!targets) return;
  const pulse = 0.55 + 0.45 * Math.sin(time / 220);
  for (const foe of targets) {
    const cx = foe.x * TILE + TILE / 2;
    const cy = foe.y * TILE + TILE / 2;
    ctx.save();
    ctx.strokeStyle = PALETTE.attackRim;
    ctx.globalAlpha = 0.6 + 0.4 * pulse;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = -time / 40;
    ctx.beginPath();
    ctx.arc(cx, cy, 41, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // four corner ticks, so "in reach" reads even in a still picture
    ctx.fillStyle = PALETTE.attackRim;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      ctx.fillRect(cx + dx * 47 - 2.5, cy + dy * 47 - 2.5, 5, 5);
    }
  }
}

function drawUnit(ctx, unit, { active, time }) {
  const cx = unit.x * TILE + TILE / 2;
  const cy = unit.y * TILE + TILE / 2;
  const flash = unit.flashUntil > time;

  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 28, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (active) {
    const pulse = 0.5 + 0.5 * Math.sin(time / 260);
    ctx.strokeStyle = `rgba(255, 244, 224, ${0.35 + 0.4 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 36 + 2 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = flash ? '#fff3e2' : '#191313';
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = flash ? '#191313' : unit.color;
  ctx.font = '700 24px "Iowan Old Style", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.glyph, cx, cy + 1);

  // health bar: a dark trough with a rim, so a full bar reads as full against the dark ground
  const width = 54;
  const left = cx - width / 2;
  const top = cy - 48;
  ctx.fillStyle = 'rgba(8, 5, 4, 0.92)';
  roundRect(ctx, left - 2, top - 2, width + 4, 12, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 236, 205, 0.28)';
  ctx.lineWidth = 1;
  roundRect(ctx, left - 2.5, top - 2.5, width + 5, 13, 5);
  ctx.stroke();
  const share = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.isPlayer ? '#8ce7a0' : '#ff7a6a';
  roundRect(ctx, left, top, Math.max(3, width * share), 8, 4);
  ctx.fill();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.ttl);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function draw(ctx, game, view) {
  const { time = 0, hover = null, reach = null, targets = null, particles = [], selected = null } = view;
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  drawGround(ctx, game);
  drawReach(ctx, reach, hover ? game.pathTo(selected, hover.x, hover.y) : null);
  drawTargetRings(ctx, targets, time);
  for (const unit of game.units) {
    if (!unit.alive) continue;
    drawUnit(ctx, unit, { active: unit.id === game.activeUnit?.id && !game.finished, time });
  }
  drawParticles(ctx, particles);
  // a soft vignette so the board sits in the page rather than floating on it
  const vignette = ctx.createRadialGradient(
    (COLS * TILE) / 2, (ROWS * TILE) / 2, (COLS * TILE) * 0.28,
    (COLS * TILE) / 2, (ROWS * TILE) / 2, (COLS * TILE) * 0.72,
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  if (game.finished) {
    ctx.fillStyle = game.outcome.result === 'win' ? 'rgba(70, 140, 90, 0.18)' : 'rgba(150, 50, 50, 0.20)';
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  }
}

export function spawnBurst(particles, x, y, color, rng, count = 12) {
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const speed = 0.6 + rng() * 2.4;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      size: 2 + rng() * 2.5,
      life: 420,
      ttl: 420,
      color,
    });
  }
}

export function stepParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.x += p.vx * dt * 0.06;
    p.y += p.vy * dt * 0.06;
    p.vy += dt * 0.0016;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

export { asKey };
