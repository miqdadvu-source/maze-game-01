// Glowmaze — The Sunken Lantern. Carry the lantern, fill the map, find the
// brass key, dodge the wardens, and open the golden exit portal. Every run
// is timed and counted; wrong turns cost time, steps, and score.

import { generateMaze, layOutRun, cellIndex } from './maze-generator.js';
import { findRoute, routeLength } from './pathfinding.js';
import { planForLevel, seedForLevel } from './level-plan.js';
import { computeMazeGeometry, canvasPointToCell, drawMaze } from './maze-renderer.js';
import { drawMinimap, exploredPercent } from './explored-minimap.js';
import { PlayerInput } from './player-input.js';
import { LanternAudio } from './lantern-audio.js';

const WALK_SPEED = 3.5;        // cells per second
const SPRINT_SPEED = 5.3;
const WARDEN_PATROL_SPEED = 1.9;
const WARDEN_CHASE_SPEED = 2.85;
const PLAYER_RADIUS = 0.30;
const CATCH_PENALTY_SECONDS = 5;
const FLARES_PER_LEVEL = 3;

const dom = {};
for (const id of [
  'maze-canvas', 'minimap-canvas', 'hud-level', 'hud-time', 'hud-steps',
  'hud-embers', 'hud-score', 'hud-key', 'map-percent', 'objective-text',
  'stamina-fill', 'flare-count', 'best-text', 'toast',
  'overlay-title', 'overlay-pause', 'overlay-win',
  'win-title', 'win-stars', 'win-time', 'win-par', 'win-steps', 'win-route',
  'win-embers', 'win-map', 'win-catches', 'win-flares', 'win-score', 'win-total',
  'btn-start', 'btn-resume', 'btn-restart-pause', 'btn-next', 'btn-replay',
  'btn-flare', 'btn-pause', 'btn-restart', 'btn-mute', 'btn-new-maze',
]) {
  dom[id] = document.getElementById(id);
}
const mazeCtx = dom['maze-canvas'].getContext('2d');
const minimapCtx = dom['minimap-canvas'].getContext('2d');
const audio = new LanternAudio();

const game = {
  mode: 'title',           // title | playing | paused | won
  level: 1,
  mazeVariant: 0,
  totalScore: 0,
  scoreBeforeLevel: 0,
  bestRuns: new Map(),
  state: null,
  lastFrameMs: performance.now(),
  toastTimer: 0,
};

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return minutes + ':' + rest.toFixed(1).padStart(4, '0');
}

function formatPar(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function startLevel(level, mazeVariant) {
  const plan = planForLevel(level);
  const seed = seedForLevel(level, mazeVariant);
  const maze = generateMaze(plan.cols, plan.rows, plan.loops, seed);
  const layout = layOutRun(maze, plan, seed);
  const geometry = computeMazeGeometry(dom['maze-canvas'], maze);
  const shortestRoute = routeLength(maze, layout.start.x, layout.start.y, layout.key.x, layout.key.y)
    + routeLength(maze, layout.key.x, layout.key.y, layout.exit.x, layout.exit.y);

  game.level = level;
  game.mazeVariant = mazeVariant;
  game.state = {
    plan,
    maze,
    layout,
    geometry,
    seed,
    shortestRoute,
    player: {
      x: layout.start.x + 0.5,
      y: layout.start.y + 0.5,
      facingX: 1,
      facingY: 0,
      moving: false,
      cellX: layout.start.x,
      cellY: layout.start.y,
    },
    key: { x: layout.key.x, y: layout.key.y, taken: false },
    hasKey: false,
    embers: layout.embers.map((ember) => ({ ...ember })),
    embersCollected: 0,
    wardens: layout.wardenPosts.map((post, i) => ({
      x: post.x + 0.5,
      y: post.y + 0.5,
      homeX: post.x,
      homeY: post.y,
      route: null,
      routeStep: 0,
      chasing: false,
      repathIn: i * 0.3,
      phase: i * 1.9,
    })),
    explored: new Set(),
    elapsed: 0,
    steps: 0,
    catches: 0,
    flaresLeft: FLARES_PER_LEVEL,
    flaresUsed: 0,
    flareRoute: null,
    flareUntil: 0,
    clickRoute: null,
    clickMarker: null,
    stamina: 1,
    particles: [],
    caughtFlashUntil: 0,
    invulnerableUntil: 0,
    lockedToastAt: 0,
    bumpAt: 0,
    heartbeatAt: 0,
    footstepDistance: 0,
    won: false,
  };
  markExploredAroundPlayer();
  updateObjective();
  updateHud(performance.now());
}

function markExploredAroundPlayer() {
  const state = game.state;
  const radius = 2.45;
  const centreX = Math.floor(state.player.x);
  const centreY = Math.floor(state.player.y);
  for (let y = centreY - 4; y <= centreY + 4; y++) {
    for (let x = centreX - 4; x <= centreX + 4; x++) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      const dx = x + 0.5 - state.player.x;
      const dy = y + 0.5 - state.player.y;
      if (dx * dx + dy * dy <= radius * radius) {
        state.explored.add(cellIndex(state.maze, x, y));
      }
    }
  }
}

function showToast(message, milliseconds) {
  dom.toast.textContent = message;
  dom.toast.hidden = false;
  window.clearTimeout(game.toastTimer);
  game.toastTimer = window.setTimeout(() => { dom.toast.hidden = true; }, milliseconds || 2600);
}

function updateObjective() {
  const state = game.state;
  if (!state.hasKey) {
    dom['objective-text'].textContent =
      '✦ Find the brass key (gold glow), gather embers, then reach the EXIT portal.';
  } else {
    dom['objective-text'].textContent =
      '✦ Key in hand — the EXIT portal is open. Run for the golden light!';
  }
}

function liveScore() {
  const state = game.state;
  const raw = state.embersCollected * 150
    + (state.hasKey ? 300 : 0)
    + Math.round((state.explored.size / state.maze.cells.length) * 400)
    - Math.floor(state.elapsed) * 2
    - state.catches * 200
    - state.flaresUsed * 25;
  return Math.max(0, raw);
}

function updateHud(nowMs) {
  const state = game.state;
  dom['hud-level'].textContent = game.level + ' · ' + state.plan.name;
  dom['hud-time'].textContent = formatTime(state.elapsed);
  dom['hud-steps'].textContent = String(state.steps);
  dom['hud-embers'].textContent = state.embersCollected + ' / ' + state.embers.length;
  dom['hud-score'].textContent = String(state.won ? game.totalScore : game.scoreBeforeLevel + liveScore());
  dom['hud-key'].textContent = state.hasKey ? '🗝 held!' : '— missing —';
  dom['hud-key'].className = state.hasKey ? 'held' : '';
  dom['map-percent'].textContent = exploredPercent(state) + '% explored';
  dom['stamina-fill'].style.width = Math.round(state.stamina * 100) + '%';
  dom['flare-count'].textContent =
    '●'.repeat(state.flaresLeft) + '○'.repeat(FLARES_PER_LEVEL - state.flaresLeft);
  void nowMs;
}

function updateBestPanel() {
  if (game.bestRuns.size === 0) {
    dom['best-text'].textContent = 'No escapes yet. The portal is waiting.';
    return;
  }
  const lines = [];
  for (const [level, best] of [...game.bestRuns.entries()].sort((a, b) => a[0] - b[0])) {
    lines.push('Level ' + level + ': ' + formatTime(best.time) + ' · ' + best.steps + ' steps · ' + best.score + ' pts');
  }
  dom['best-text'].textContent = lines.join('  |  ');
}

// ---------- movement and collision ----------

function wallSegmentsNear(state, x, y) {
  const segments = [];
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (let yy = cy - 1; yy <= cy + 1; yy++) {
    for (let xx = cx - 1; xx <= cx + 1; xx++) {
      if (xx < 0 || yy < 0 || xx >= state.maze.cols || yy >= state.maze.rows) continue;
      const cell = state.maze.cells[cellIndex(state.maze, xx, yy)];
      if (cell.walls.n) segments.push([xx, yy, xx + 1, yy]);
      if (cell.walls.s) segments.push([xx, yy + 1, xx + 1, yy + 1]);
      if (cell.walls.w) segments.push([xx, yy, xx, yy + 1]);
      if (cell.walls.e) segments.push([xx + 1, yy, xx + 1, yy + 1]);
    }
  }
  return segments;
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const nearX = x1 + t * dx;
  const nearY = y1 + t * dy;
  return Math.hypot(px - nearX, py - nearY);
}

function collidesWithWall(state, x, y) {
  for (const [x1, y1, x2, y2] of wallSegmentsNear(state, x, y)) {
    if (distanceToSegment(x, y, x1, y1, x2, y2) < PLAYER_RADIUS) return true;
  }
  return false;
}

// Move with axis separation so the keeper slides along walls instead of
// sticking to them. Returns how far the keeper actually travelled.
function moveKeeper(state, dx, dy, nowMs) {
  const beforeX = state.player.x;
  const beforeY = state.player.y;
  if (dx !== 0 && !collidesWithWall(state, state.player.x + dx, state.player.y)) {
    state.player.x += dx;
  }
  if (dy !== 0 && !collidesWithWall(state, state.player.x, state.player.y + dy)) {
    state.player.y += dy;
  }
  const travelled = Math.hypot(state.player.x - beforeX, state.player.y - beforeY);
  const wanted = Math.hypot(dx, dy);
  if (wanted > 0 && travelled < wanted * 0.25 && nowMs - state.bumpAt > 450) {
    state.bumpAt = nowMs;
    audio.wallBump();
  }
  return travelled;
}

function followRoute(state, route, speed, dt) {
  // Walk waypoint to waypoint; returns true when the route is finished.
  while (route.length > 0) {
    const target = route[0];
    const dx = target.x + 0.5 - state.player.x;
    const dy = target.y + 0.5 - state.player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.08) {
      route.shift();
      continue;
    }
    const step = Math.min(distance, speed * dt);
    state.player.facingX = dx / distance;
    state.player.facingY = dy / distance;
    moveKeeper(state, (dx / distance) * step, (dy / distance) * step, performance.now());
    return false;
  }
  return true;
}

// ---------- wardens ----------

function updateWardens(state, dt, nowMs) {
  for (const warden of state.wardens) {
    warden.repathIn -= dt;
    const playerCellX = Math.floor(state.player.x);
    const playerCellY = Math.floor(state.player.y);
    const wardenCellX = Math.floor(warden.x);
    const wardenCellY = Math.floor(warden.y);
    const routeToPlayer = findRoute(state.maze, wardenCellX, wardenCellY, playerCellX, playerCellY);
    const cellsAway = routeToPlayer ? routeToPlayer.length - 1 : 999;
    const wasChasing = warden.chasing;
    warden.chasing = cellsAway <= 6 && nowMs > state.invulnerableUntil;
    if (warden.chasing && !wasChasing) showToast('👁 A warden has your glow — run!', 1800);

    if (warden.chasing) {
      if (warden.repathIn <= 0) {
        warden.route = routeToPlayer ? routeToPlayer.slice(1) : null;
        warden.repathIn = 0.45;
      }
    } else if (!warden.route || warden.route.length === 0) {
      // Patrol: wander to a far corridor, then pick another.
      const targetX = Math.floor(Math.random() * state.maze.cols);
      const targetY = Math.floor(Math.random() * state.maze.rows);
      const patrol = findRoute(state.maze, wardenCellX, wardenCellY, targetX, targetY);
      warden.route = patrol ? patrol.slice(1) : null;
    }

    if (warden.route && warden.route.length > 0) {
      const speed = warden.chasing ? WARDEN_CHASE_SPEED : WARDEN_PATROL_SPEED;
      const target = warden.route[0];
      const dx = target.x + 0.5 - warden.x;
      const dy = target.y + 0.5 - warden.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 0.07) {
        warden.route.shift();
      } else {
        const step = Math.min(distance, speed * dt);
        warden.x += (dx / distance) * step;
        warden.y += (dy / distance) * step;
      }
    }

    const catchDistance = Math.hypot(warden.x - state.player.x, warden.y - state.player.y);
    if (catchDistance < 2.6 && nowMs - state.heartbeatAt > 900) {
      state.heartbeatAt = nowMs;
      audio.wardenNear();
    }
    if (catchDistance < 0.46 && nowMs > state.invulnerableUntil && !state.won) {
      catchKeeper(state, warden, nowMs);
    }
  }
}

function catchKeeper(state, warden, nowMs) {
  state.catches += 1;
  state.elapsed += CATCH_PENALTY_SECONDS;
  state.caughtFlashUntil = nowMs + 450;
  state.invulnerableUntil = nowMs + 2500;
  state.player.x = state.layout.start.x + 0.5;
  state.player.y = state.layout.start.y + 0.5;
  state.clickRoute = null;
  warden.x = warden.homeX + 0.5;
  warden.y = warden.homeY + 0.5;
  warden.route = null;
  warden.chasing = false;
  burstParticles(state, state.player.x, state.player.y, '#ff4d6d', 26);
  audio.wardenCatch();
  showToast('🕯 Caught! Back to START, +' + CATCH_PENALTY_SECONDS + 's on the clock.', 3000);
  markExploredAroundPlayer();
}

// ---------- pickups, flare, winning ----------

function burstParticles(state, x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 2.2;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      life: 0.7 + Math.random() * 0.7,
      maxLife: 1.4,
      size: 2 + Math.random() * 3.5,
      colour,
    });
  }
}

function checkPickups(state, nowMs) {
  for (const ember of state.embers) {
    if (ember.taken) continue;
    if (Math.hypot(ember.x + 0.5 - state.player.x, ember.y + 0.5 - state.player.y) < 0.52) {
      ember.taken = true;
      state.embersCollected += 1;
      burstParticles(state, ember.x + 0.5, ember.y + 0.5, '#ff9d5c', 16);
      audio.emberChime(state.embersCollected);
      showToast('🔥 Ember ' + state.embersCollected + ' of ' + state.embers.length + ' recovered (+150)', 1600);
    }
  }
  if (!state.key.taken
      && Math.hypot(state.key.x + 0.5 - state.player.x, state.key.y + 0.5 - state.player.y) < 0.55) {
    state.key.taken = true;
    state.hasKey = true;
    burstParticles(state, state.key.x + 0.5, state.key.y + 0.5, '#ffc93c', 34);
    audio.keyPickup();
    setTimeout(() => audio.portalUnlocked(), 320);
    showToast('🗝 Brass key found! The EXIT portal is open — run for the gold light!', 3400);
    updateObjective();
  }
  const exitDistance = Math.hypot(
    state.layout.exit.x + 0.5 - state.player.x,
    state.layout.exit.y + 0.5 - state.player.y);
  if (exitDistance < 0.55 && !state.won) {
    if (state.hasKey) {
      winLevel(state, nowMs);
    } else if (nowMs - state.lockedToastAt > 2600) {
      state.lockedToastAt = nowMs;
      audio.lockedRattle();
      showToast('🔒 The portal is locked. Find the brass key first!', 2600);
    }
  }
}

function burnFlare() {
  const state = game.state;
  if (game.mode !== 'playing') return;
  if (state.flaresLeft <= 0) {
    showToast('No flares left — trust your map.', 1800);
    return;
  }
  const target = state.hasKey ? state.layout.exit : state.key;
  const route = findRoute(
    state.maze,
    Math.floor(state.player.x), Math.floor(state.player.y),
    target.x, target.y);
  if (!route) return;
  state.flaresLeft -= 1;
  state.flaresUsed += 1;
  state.flareRoute = route;
  state.flareUntil = performance.now() + 4500;
  for (const step of route) state.explored.add(cellIndex(state.maze, step.x, step.y));
  audio.flareBurn();
  showToast(state.hasKey ? '✦ Flare lit: route to the EXIT portal.' : '✦ Flare lit: route to the brass key.', 2200);
}

function winLevel(state, nowMs) {
  state.won = true;
  game.mode = 'won';
  burstParticles(state, state.layout.exit.x + 0.5, state.layout.exit.y + 0.5, '#ffe27a', 70);
  burstParticles(state, state.player.x, state.player.y, '#7ef0c9', 40);
  audio.levelWon();

  const timeBonus = Math.max(0, Math.round((state.plan.parSeconds - state.elapsed) * 10));
  const levelScore = 1000 + liveScore() + timeBonus;
  game.totalScore = game.scoreBeforeLevel + levelScore;

  const stars = (state.elapsed <= state.plan.parSeconds && state.catches === 0) ? 3
    : (state.elapsed <= state.plan.parSeconds * 1.7) ? 2 : 1;
  dom['win-title'].textContent = 'Level ' + game.level + ' escaped!';
  dom['win-stars'].textContent = '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars);
  dom['win-time'].textContent = formatTime(state.elapsed);
  dom['win-par'].textContent = formatPar(state.plan.parSeconds);
  dom['win-steps'].textContent = String(state.steps);
  dom['win-route'].textContent = String(state.shortestRoute) + ' steps';
  dom['win-embers'].textContent = state.embersCollected + ' / ' + state.embers.length;
  dom['win-map'].textContent = exploredPercent(state) + '%';
  dom['win-catches'].textContent = String(state.catches);
  dom['win-flares'].textContent = String(state.flaresUsed);
  dom['win-score'].textContent = String(levelScore);
  dom['win-total'].textContent = String(game.totalScore);

  const previousBest = game.bestRuns.get(game.level);
  if (!previousBest || state.elapsed < previousBest.time) {
    game.bestRuns.set(game.level, { time: state.elapsed, steps: state.steps, score: levelScore });
    updateBestPanel();
  }
  dom['overlay-win'].hidden = false;
  void nowMs;
}

// ---------- main loop ----------

function updatePlaying(dt, nowMs) {
  const state = game.state;
  state.elapsed += dt;

  const direction = input.walkDirection();
  const sprinting = input.sprintHeld && state.stamina > 0.02;
  if (sprinting && (direction.dx !== 0 || direction.dy !== 0 || state.clickRoute)) {
    state.stamina = Math.max(0, state.stamina - dt * 0.38);
  } else {
    state.stamina = Math.min(1, state.stamina + dt * 0.30);
  }
  const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;

  let travelled = 0;
  if (direction.dx !== 0 || direction.dy !== 0) {
    state.clickRoute = null; // keys always outrank a mouse route
    state.player.facingX = direction.dx;
    state.player.facingY = direction.dy;
    travelled = moveKeeper(state, direction.dx * speed * dt, direction.dy * speed * dt, nowMs);
  } else if (state.clickRoute && state.clickRoute.length > 0) {
    const beforeX = state.player.x;
    const beforeY = state.player.y;
    if (followRoute(state, state.clickRoute, speed, dt)) state.clickRoute = null;
    travelled = Math.hypot(state.player.x - beforeX, state.player.y - beforeY);
  }
  state.player.moving = travelled > 0.001;
  if (state.player.moving) {
    state.footstepDistance += travelled;
    if (state.footstepDistance > 0.55) {
      state.footstepDistance = 0;
      audio.footstep(sprinting);
    }
  }

  const cellX = Math.floor(state.player.x);
  const cellY = Math.floor(state.player.y);
  if (cellX !== state.player.cellX || cellY !== state.player.cellY) {
    state.player.cellX = cellX;
    state.player.cellY = cellY;
    state.steps += 1;
  }
  markExploredAroundPlayer();
  checkPickups(state, nowMs);
  if (game.mode === 'playing') updateWardens(state, dt, nowMs);
}

function updateParticles(state, dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 1.6 * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - game.lastFrameMs) / 1000);
  game.lastFrameMs = nowMs;
  if (game.mode === 'playing') updatePlaying(dt, nowMs);
  updateParticles(game.state, dt);
  drawMaze(mazeCtx, dom['maze-canvas'], game.state, nowMs);
  drawMinimap(minimapCtx, dom['minimap-canvas'], game.state, nowMs);
  updateHud(nowMs);
  requestAnimationFrame(frame);
}

// ---------- controls wiring ----------

function beginRun() {
  audio.ensureStarted();
  dom['overlay-title'].hidden = true;
  dom['overlay-win'].hidden = true;
  dom['overlay-pause'].hidden = true;
  game.mode = 'playing';
  showToast('✦ Find the brass key, then reach the EXIT portal. Mind the wardens!', 3400);
}

function restartLevel() {
  audio.ensureStarted();
  startLevel(game.level, game.mazeVariant);
  dom['overlay-win'].hidden = true;
  dom['overlay-pause'].hidden = true;
  dom['overlay-title'].hidden = true;
  game.mode = 'playing';
  showToast('↺ Level ' + game.level + ' restarted — clock and steps reset.', 2200);
}

function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused';
    dom['overlay-pause'].hidden = false;
  } else if (game.mode === 'paused') {
    game.mode = 'playing';
    dom['overlay-pause'].hidden = true;
  }
}

function toggleMute() {
  audio.ensureStarted();
  audio.setMuted(!audio.muted);
  dom['btn-mute'].textContent = audio.muted ? '🔇 Muted' : '🔊 Sound';
  showToast(audio.muted ? 'Sound off.' : 'Sound on.', 1200);
}

function nextLevel() {
  game.scoreBeforeLevel = game.totalScore;
  startLevel(game.level + 1, 0);
  dom['overlay-win'].hidden = true;
  game.mode = 'playing';
  showToast('▼ Level ' + game.level + ' · ' + game.state.plan.name + ' — bigger, darker, better guarded.', 3400);
}

const input = new PlayerInput(dom['maze-canvas'], {
  onFlare: () => { audio.ensureStarted(); burnFlare(); },
  onPauseToggle: () => togglePause(),
  onRestart: () => { if (game.mode !== 'title') restartLevel(); },
  onMuteToggle: () => toggleMute(),
  onConfirm: () => {
    if (game.mode === 'title') beginRun();
    else if (game.mode === 'won') nextLevel();
    else if (game.mode === 'paused') togglePause();
  },
  onCanvasClick: (px, py) => {
    audio.ensureStarted();
    if (game.mode !== 'playing') return;
    const state = game.state;
    const cell = canvasPointToCell(state.geometry, state.maze, px, py);
    if (!cell) return;
    const route = findRoute(
      state.maze,
      Math.floor(state.player.x), Math.floor(state.player.y),
      cell.x, cell.y);
    if (!route || route.length < 2) return;
    state.clickRoute = route.slice(1);
    state.clickMarker = { x: cell.x, y: cell.y, until: performance.now() + 700 };
  },
});

dom['btn-start'].addEventListener('click', beginRun);
dom['btn-resume'].addEventListener('click', togglePause);
dom['btn-restart-pause'].addEventListener('click', restartLevel);
dom['btn-next'].addEventListener('click', nextLevel);
dom['btn-replay'].addEventListener('click', restartLevel);
dom['btn-flare'].addEventListener('click', () => { audio.ensureStarted(); burnFlare(); });
dom['btn-pause'].addEventListener('click', togglePause);
dom['btn-restart'].addEventListener('click', restartLevel);
dom['btn-mute'].addEventListener('click', toggleMute);
dom['btn-new-maze'].addEventListener('click', () => {
  audio.ensureStarted();
  startLevel(game.level, game.mazeVariant + 1);
  dom['overlay-title'].hidden = true;
  dom['overlay-win'].hidden = true;
  dom['overlay-pause'].hidden = true;
  game.mode = 'playing';
  showToast('🎲 A fresh maze for level ' + game.level + ' — same depth, new halls.', 2600);
});

startLevel(1, 0);
updateBestPanel();
requestAnimationFrame(frame);

// A small handle for play-testing and curious players in the console.
window.glowmaze = { game, startLevel, beginRun, burnFlare, restartLevel, nextLevel };
