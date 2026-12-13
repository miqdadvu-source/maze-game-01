// Drawing the halls: stone walls that read at a glance, lantern light on
// explored corridors, a golden exit portal you can always find, and the
// keeper, wardens, embers and brass key as simple bold shapes.

import { cellIndex } from './maze-generator.js';

export function computeMazeGeometry(canvas, maze) {
  const pad = 26;
  const cell = Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows);
  const width = cell * maze.cols;
  const height = cell * maze.rows;
  return {
    cell,
    originX: (canvas.width - width) / 2,
    originY: (canvas.height - height) / 2,
    width,
    height,
  };
}

export function cellCentre(geometry, cellX, cellY) {
  return {
    x: geometry.originX + (cellX + 0.5) * geometry.cell,
    y: geometry.originY + (cellY + 0.5) * geometry.cell,
  };
}

export function canvasPointToCell(geometry, maze, px, py) {
  const x = Math.floor((px - geometry.originX) / geometry.cell);
  const y = Math.floor((py - geometry.originY) / geometry.cell);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return { x, y };
}

function lightLevelAt(state, cellX, cellY) {
  const dx = cellX + 0.5 - state.player.x;
  const dy = cellY + 0.5 - state.player.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const radius = state.plan.lantern;
  if (distance >= radius) return 0;
  const t = 1 - distance / radius;
  return t * t * (3 - 2 * t);
}

export function drawMaze(ctx, canvas, state, nowMs) {
  const { maze, geometry } = state;
  const cell = geometry.cell;
  drawBackdrop(ctx, canvas);
  drawFloors(ctx, state);
  drawFlareRoute(ctx, state, nowMs);
  drawExitPortal(ctx, state, nowMs);
  drawEmbers(ctx, state, nowMs);
  if (!state.key.taken) drawBrassKey(ctx, state, nowMs);
  drawWalls(ctx, state);
  drawClickMarker(ctx, state, nowMs);
  for (const warden of state.wardens) drawWarden(ctx, state, warden, nowMs);
  drawKeeper(ctx, state, nowMs);
  drawParticles(ctx, state);
  drawLanternGlow(ctx, canvas, state);
  if (state.caughtFlashUntil > nowMs) {
    ctx.fillStyle = 'rgba(255, 45, 85, 0.16)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  void cell;
}

function drawBackdrop(ctx, canvas) {
  const gradient = ctx.createRadialGradient(
    canvas.width * 0.5, canvas.height * 0.45, 80,
    canvas.width * 0.5, canvas.height * 0.5, canvas.width * 0.75);
  gradient.addColorStop(0, '#14213f');
  gradient.addColorStop(0.6, '#0c1529');
  gradient.addColorStop(1, '#060a16');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawFloors(ctx, state) {
  const { maze, geometry } = state;
  const cell = geometry.cell;
  for (const c of maze.cells) {
    const px = geometry.originX + c.x * cell;
    const py = geometry.originY + c.y * cell;
    const explored = state.explored.has(cellIndex(maze, c.x, c.y));
    const light = lightLevelAt(state, c.x, c.y);
    if (light > 0.03) {
      // Lantern light blends explored teal stone toward warm sand, so the
      // lit pool fades smoothly instead of ending in a hard square edge.
      const t = Math.pow(light, 1.4) * 0.82;
      const r = Math.round(39 + (168 - 39) * t);
      const g = Math.round(75 + (118 - 75) * t);
      const b = Math.round(94 + (62 - 94) * t);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    } else if (explored) {
      ctx.fillStyle = ((c.x + c.y) % 2 === 0) ? '#274b5e' : '#224355';
    } else {
      ctx.fillStyle = ((c.x + c.y) % 2 === 0) ? '#131e38' : '#111a30';
    }
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
  }
  // Start flag so a caught keeper knows where they were sent back to.
  const start = cellCentre(geometry, state.layout.start.x, state.layout.start.y);
  ctx.fillStyle = 'rgba(126, 240, 201, 0.95)';
  ctx.font = `bold ${Math.max(9, cell * 0.34)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('START', geometry.originX + 4, start.y + cell * 0.42);
  ctx.textAlign = 'center';
}

function drawWalls(ctx, state) {
  const { maze, geometry } = state;
  const cell = geometry.cell;
  ctx.lineCap = 'round';
  const segments = [];
  for (const c of maze.cells) {
    const px = geometry.originX + c.x * cell;
    const py = geometry.originY + c.y * cell;
    const explored = state.explored.has(cellIndex(maze, c.x, c.y));
    const light = lightLevelAt(state, c.x, c.y);
    if (c.walls.n) segments.push([px, py, px + cell, py, explored, light]);
    if (c.walls.w) segments.push([px, py, px, py + cell, explored, light]);
    if (c.x === maze.cols - 1 && c.walls.e) segments.push([px + cell, py, px + cell, py + cell, explored, light]);
    if (c.y === maze.rows - 1 && c.walls.s) segments.push([px, py + cell, px + cell, py + cell, explored, light]);
  }
  // Dark under-stroke first, then the lit stone face, so walls pop.
  for (const pass of [0, 1]) {
    for (const [x1, y1, x2, y2, explored, light] of segments) {
      if (pass === 0) {
        ctx.strokeStyle = 'rgba(2, 5, 12, 0.85)';
        ctx.lineWidth = Math.max(5, cell * 0.30);
      } else if (light > 0.05) {
        const v = Math.round(120 + light * 110);
        ctx.strokeStyle = `rgb(${v}, ${Math.round(v * 0.78)}, ${Math.round(v * 0.42)})`;
        ctx.lineWidth = Math.max(3.5, cell * 0.21);
      } else if (explored) {
        ctx.strokeStyle = '#5f87a8';
        ctx.lineWidth = Math.max(3.5, cell * 0.21);
      } else {
        ctx.strokeStyle = '#3d5480';
        ctx.lineWidth = Math.max(3, cell * 0.18);
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }
}

function drawExitPortal(ctx, state, nowMs) {
  const { geometry } = state;
  const cell = geometry.cell;
  const centre = cellCentre(geometry, state.layout.exit.x, state.layout.exit.y);
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 320);
  // Beacon beam: the way out is worth finding and never fully hidden.
  const beam = ctx.createLinearGradient(centre.x, centre.y - cell * 2.6, centre.x, centre.y);
  beam.addColorStop(0, 'rgba(255, 210, 80, 0)');
  beam.addColorStop(1, `rgba(255, 210, 80, ${0.30 + pulse * 0.22})`);
  ctx.fillStyle = beam;
  ctx.fillRect(centre.x - cell * 0.20, centre.y - cell * 2.6, cell * 0.40, cell * 2.6);
  // Halo and swirling ring.
  const halo = ctx.createRadialGradient(centre.x, centre.y, 2, centre.x, centre.y, cell * 1.05);
  halo.addColorStop(0, 'rgba(255, 240, 170, 0.95)');
  halo.addColorStop(0.45, 'rgba(255, 190, 60, 0.55)');
  halo.addColorStop(1, 'rgba(255, 170, 40, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, cell * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffe27a';
  ctx.lineWidth = Math.max(3, cell * 0.14);
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, cell * (0.34 + pulse * 0.05), nowMs / 500, nowMs / 500 + Math.PI * 1.65);
  ctx.stroke();
  ctx.strokeStyle = '#fff7d6';
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, cell * 0.22, -nowMs / 380, -nowMs / 380 + Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, cell * 0.10, 0, Math.PI * 2);
  ctx.fill();
  if (!state.hasKey) drawPadlock(ctx, centre.x, centre.y + cell * 0.02, cell * 0.30);
  // EXIT label with a dark plate, readable even shrunk.
  const label = state.hasKey ? 'EXIT OPEN' : 'EXIT 🔒';
  ctx.font = `bold ${Math.max(11, cell * 0.42)}px Trebuchet MS, sans-serif`;
  const textWidth = ctx.measureText(label).width;
  // Keep the label on-canvas when the portal hugs the top row.
  const labelY = centre.y - cell * 0.62 < cell * 0.95
    ? centre.y + cell * 0.98
    : centre.y - cell * 0.62;
  ctx.fillStyle = 'rgba(20, 12, 0, 0.82)';
  roundRect(ctx, centre.x - textWidth / 2 - 7, labelY - cell * 0.34, textWidth + 14, cell * 0.48, 6);
  ctx.fill();
  ctx.strokeStyle = '#ffc93c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffe27a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, centre.x, labelY - cell * 0.09);
  ctx.textBaseline = 'alphabetic';
}

function drawPadlock(ctx, cx, cy, size) {
  ctx.strokeStyle = '#5a3a08';
  ctx.lineWidth = Math.max(2, size * 0.16);
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.18, size * 0.30, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#8a5a10';
  roundRect(ctx, cx - size * 0.42, cy - size * 0.18, size * 0.84, size * 0.72, size * 0.14);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(cx, cy + size * 0.12, size * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

function drawBrassKey(ctx, state, nowMs) {
  const { geometry } = state;
  const cell = geometry.cell;
  const centre = cellCentre(geometry, state.key.x, state.key.y);
  const bob = Math.sin(nowMs / 300) * cell * 0.06;
  const cy = centre.y + bob;
  const glow = ctx.createRadialGradient(centre.x, cy, 1, centre.x, cy, cell * 0.75);
  glow.addColorStop(0, 'rgba(255, 200, 80, 0.75)');
  glow.addColorStop(1, 'rgba(255, 170, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(centre.x, cy, cell * 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(centre.x, cy);
  ctx.rotate(-0.6);
  ctx.strokeStyle = '#ffc93c';
  ctx.fillStyle = '#ffc93c';
  ctx.lineWidth = Math.max(3, cell * 0.13);
  ctx.beginPath();
  ctx.arc(-cell * 0.20, 0, cell * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-cell * 0.05, 0);
  ctx.lineTo(cell * 0.38, 0);
  ctx.stroke();
  ctx.fillRect(cell * 0.20, 0, cell * 0.09, cell * 0.20);
  ctx.fillRect(cell * 0.33, 0, cell * 0.09, cell * 0.26);
  ctx.restore();
}

function drawEmbers(ctx, state, nowMs) {
  const { geometry } = state;
  const cell = geometry.cell;
  state.embers.forEach((ember, i) => {
    if (ember.taken) return;
    const centre = cellCentre(geometry, ember.x, ember.y);
    const flicker = 0.82 + 0.18 * Math.sin(nowMs / 140 + i * 1.7);
    const r = cell * 0.20 * flicker;
    const glow = ctx.createRadialGradient(centre.x, centre.y, 1, centre.x, centre.y, cell * 0.62);
    glow.addColorStop(0, 'rgba(255, 160, 70, 0.8)');
    glow.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, cell * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // Flame teardrop.
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath();
    ctx.moveTo(centre.x, centre.y - r * 1.5);
    ctx.quadraticCurveTo(centre.x + r, centre.y - r * 0.2, centre.x + r * 0.72, centre.y + r * 0.55);
    ctx.quadraticCurveTo(centre.x, centre.y + r * 1.05, centre.x - r * 0.72, centre.y + r * 0.55);
    ctx.quadraticCurveTo(centre.x - r, centre.y - r * 0.2, centre.x, centre.y - r * 1.5);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(centre.x, centre.y + r * 0.25, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawFlareRoute(ctx, state, nowMs) {
  if (!state.flareRoute || state.flareUntil <= nowMs) return;
  const { geometry } = state;
  const fade = Math.min(1, (state.flareUntil - nowMs) / 900);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = '#53f5d2';
  ctx.lineWidth = Math.max(3, geometry.cell * 0.16);
  ctx.lineCap = 'round';
  ctx.setLineDash([1, geometry.cell * 0.42]);
  ctx.lineDashOffset = -nowMs / 28;
  ctx.beginPath();
  state.flareRoute.forEach((step, i) => {
    const point = cellCentre(geometry, step.x, step.y);
    if (i === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawClickMarker(ctx, state, nowMs) {
  if (!state.clickMarker || state.clickMarker.until <= nowMs) return;
  const point = cellCentre(state.geometry, state.clickMarker.x, state.clickMarker.y);
  const t = 1 - (state.clickMarker.until - nowMs) / 700;
  ctx.strokeStyle = 'rgba(126, 240, 201, 0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(point.x, point.y, state.geometry.cell * (0.16 + t * 0.30), 0, Math.PI * 2);
  ctx.stroke();
}

function drawKeeper(ctx, state, nowMs) {
  const { geometry } = state;
  const cell = geometry.cell;
  const px = geometry.originX + state.player.x * cell;
  const py = geometry.originY + state.player.y * cell;
  // Slightly larger than life so the keeper reads when shrunk.
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1.22, 1.22);
  ctx.translate(-px, -py);
  const bob = state.player.moving ? Math.abs(Math.sin(nowMs / 95)) * cell * 0.05 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(px, py + cell * 0.34, cell * 0.30, cell * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Teal cloak.
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath();
  ctx.moveTo(px, py - cell * 0.42 - bob);
  ctx.quadraticCurveTo(px + cell * 0.34, py - cell * 0.05, px + cell * 0.30, py + cell * 0.36);
  ctx.quadraticCurveTo(px, py + cell * 0.46, px - cell * 0.30, py + cell * 0.36);
  ctx.quadraticCurveTo(px - cell * 0.34, py - cell * 0.05, px, py - cell * 0.42 - bob);
  ctx.fill();
  ctx.strokeStyle = '#7ef0c9';
  ctx.lineWidth = Math.max(1.5, cell * 0.05);
  ctx.stroke();
  // Hood and face, eyes toward facing.
  ctx.fillStyle = '#0a5a63';
  ctx.beginPath();
  ctx.arc(px, py - cell * 0.20 - bob, cell * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(px, py - cell * 0.17 - bob, cell * 0.155, 0, Math.PI * 2);
  ctx.fill();
  const lookX = state.player.facingX * cell * 0.05;
  const lookY = state.player.facingY * cell * 0.04;
  ctx.fillStyle = '#20304a';
  ctx.beginPath();
  ctx.arc(px - cell * 0.06 + lookX, py - cell * 0.18 - bob + lookY, cell * 0.028, 0, Math.PI * 2);
  ctx.arc(px + cell * 0.06 + lookX, py - cell * 0.18 - bob + lookY, cell * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // The lantern itself, held out front, swinging as you walk.
  const swing = state.player.moving ? Math.sin(nowMs / 110) * cell * 0.05 : 0;
  const lx = px + state.player.facingX * cell * 0.34 + swing;
  const ly = py + cell * 0.08 + state.player.facingY * cell * 0.18;
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, cell * 0.85);
  glow.addColorStop(0, 'rgba(255, 230, 150, 0.95)');
  glow.addColorStop(0.4, 'rgba(255, 190, 70, 0.45)');
  glow.addColorStop(1, 'rgba(255, 170, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, cell * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe27a';
  roundRect(ctx, lx - cell * 0.11, ly - cell * 0.15, cell * 0.22, cell * 0.30, cell * 0.06);
  ctx.fill();
  ctx.strokeStyle = '#8a5a10';
  ctx.lineWidth = Math.max(1.5, cell * 0.045);
  ctx.stroke();
  if (state.hasKey) {
    ctx.font = `${Math.max(12, cell * 0.5)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('🗝', px + cell * 0.42, py - cell * 0.34 - bob);
  }
  ctx.restore();
}

function drawWarden(ctx, state, warden, nowMs) {
  const { geometry } = state;
  const cell = geometry.cell;
  const px = geometry.originX + warden.x * cell;
  const py = geometry.originY + warden.y * cell;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1.18, 1.18);
  ctx.translate(-px, -py);
  const hover = Math.sin(nowMs / 260 + warden.phase) * cell * 0.05;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(px, py + cell * 0.36, cell * 0.32, cell * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Violet hooded cloak with a ragged hem.
  ctx.fillStyle = warden.chasing ? '#7a1030' : '#3d1d63';
  ctx.beginPath();
  ctx.moveTo(px, py - cell * 0.46 + hover);
  ctx.quadraticCurveTo(px + cell * 0.38, py - cell * 0.08 + hover, px + cell * 0.34, py + cell * 0.34);
  ctx.lineTo(px + cell * 0.17, py + cell * 0.24);
  ctx.lineTo(px, py + cell * 0.38);
  ctx.lineTo(px - cell * 0.17, py + cell * 0.24);
  ctx.lineTo(px - cell * 0.34, py + cell * 0.34);
  ctx.quadraticCurveTo(px - cell * 0.38, py - cell * 0.08 + hover, px, py - cell * 0.46 + hover);
  ctx.fill();
  ctx.strokeStyle = warden.chasing ? '#ff4d6d' : '#9a6bff';
  ctx.lineWidth = Math.max(1.5, cell * 0.05);
  ctx.stroke();
  // Dark hood, two red eyes.
  ctx.fillStyle = '#160a2e';
  ctx.beginPath();
  ctx.arc(px, py - cell * 0.20 + hover, cell * 0.21, 0, Math.PI * 2);
  ctx.fill();
  const eyeGlow = warden.chasing ? '#ff2038' : '#ff4d6d';
  ctx.fillStyle = eyeGlow;
  ctx.shadowColor = eyeGlow;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(px - cell * 0.075, py - cell * 0.20 + hover, cell * 0.038, 0, Math.PI * 2);
  ctx.arc(px + cell * 0.075, py - cell * 0.20 + hover, cell * 0.038, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (warden.chasing) {
    ctx.fillStyle = '#ff4d6d';
    ctx.font = `bold ${Math.max(13, cell * 0.55)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', px, py - cell * 0.56 + hover);
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(
      state.geometry.originX + particle.x * state.geometry.cell,
      state.geometry.originY + particle.y * state.geometry.cell,
      particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLanternGlow(ctx, canvas, state) {
  const { geometry } = state;
  const px = geometry.originX + state.player.x * geometry.cell;
  const py = geometry.originY + state.player.y * geometry.cell;
  const radius = state.plan.lantern * geometry.cell * 1.55;
  const shade = ctx.createRadialGradient(px, py, radius * 0.32, px, py, radius);
  shade.addColorStop(0, 'rgba(3, 6, 14, 0)');
  shade.addColorStop(0.72, 'rgba(3, 6, 14, 0.18)');
  shade.addColorStop(1, 'rgba(3, 6, 14, 0.52)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const warm = ctx.createRadialGradient(px, py, 4, px, py, radius * 0.55);
  warm.addColorStop(0, 'rgba(255, 205, 100, 0.20)');
  warm.addColorStop(1, 'rgba(255, 205, 100, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

export function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}
