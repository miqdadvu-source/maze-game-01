// The map that fills as you go: explored corridors are inked in bright
// teal, unexplored halls stay dark, and the exit beacon, key, wardens and
// keeper ride on top so the next decision is always visible.

import { cellIndex } from './maze-generator.js';

export function exploredPercent(state) {
  return Math.round((state.explored.size / state.maze.cells.length) * 100);
}

export function drawMinimap(ctx, canvas, state, nowMs) {
  const { maze } = state;
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const pad = 8;
  const cell = Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows);
  const originX = (canvas.width - cell * maze.cols) / 2;
  const originY = (canvas.height - cell * maze.rows) / 2;

  for (const c of maze.cells) {
    const explored = state.explored.has(cellIndex(maze, c.x, c.y));
    const px = originX + c.x * cell;
    const py = originY + c.y * cell;
    ctx.fillStyle = explored ? '#1f6f78' : '#0d1526';
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    if (!explored) continue;
    ctx.strokeStyle = '#a8e6de';
    ctx.lineWidth = Math.max(1, cell * 0.16);
    ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (c.x === maze.cols - 1 && c.walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (c.y === maze.rows - 1 && c.walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    ctx.stroke();
  }

  const centreOf = (cellX, cellY) => ({
    x: originX + (cellX + 0.5) * cell,
    y: originY + (cellY + 0.5) * cell,
  });

  // Embers only once their corridor is inked in.
  for (const ember of state.embers) {
    if (ember.taken || !state.explored.has(cellIndex(maze, ember.x, ember.y))) continue;
    const point = centreOf(ember.x, ember.y);
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath();
    ctx.arc(point.x, point.y, Math.max(2, cell * 0.20), 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass key marker once seen (or once held, it leaves the map).
  if (!state.key.taken && state.explored.has(cellIndex(maze, state.key.x, state.key.y))) {
    const point = centreOf(state.key.x, state.key.y);
    ctx.fillStyle = '#ffc93c';
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(Math.PI / 4);
    const s = Math.max(3.5, cell * 0.34);
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }

  // Wardens show only on inked corridors: fair warning, not omniscience.
  for (const warden of state.wardens) {
    const wx = Math.floor(warden.x);
    const wy = Math.floor(warden.y);
    if (!state.explored.has(cellIndex(maze, wx, wy))) continue;
    const point = { x: originX + warden.x * cell, y: originY + warden.y * cell };
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(point.x, point.y, Math.max(3, cell * 0.30), 0, Math.PI * 2);
    ctx.fill();
  }

  // Exit beacon: always marked, pulsing, impossible to lose.
  const exit = centreOf(state.layout.exit.x, state.layout.exit.y);
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 300);
  ctx.fillStyle = `rgba(255, 201, 60, ${0.35 + pulse * 0.4})`;
  ctx.beginPath();
  ctx.arc(exit.x, exit.y, Math.max(6, cell * (0.75 + pulse * 0.3)), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe27a';
  ctx.font = `bold ${Math.max(10, cell * 0.95)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', exit.x, exit.y + 1);
  ctx.textBaseline = 'alphabetic';

  // Keeper: white dot with a lantern ring.
  const keeper = { x: originX + state.player.x * cell, y: originY + state.player.y * cell };
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(keeper.x, keeper.y, Math.max(5, cell * 0.52), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(keeper.x, keeper.y, Math.max(3, cell * 0.32), 0, Math.PI * 2);
  ctx.fill();
}
