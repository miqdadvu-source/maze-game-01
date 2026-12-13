// Maze carving and fair placement of the key, embers, wardens and exit.
// A maze is a grid of cells; each cell knows which of its four walls stand.

import { makeSeededRandom, shuffleInPlace } from './seeded-random.js';
import { distancesFrom } from './pathfinding.js';

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function insideMaze(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

// Recursive-backtracker carving, then a few walls knocked through ("loops")
// so a warden can be dodged around a block instead of cornering you.
export function generateMaze(cols, rows, loopChance, seed) {
  const random = makeSeededRandom(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const maze = { cols, rows, cells };
  const stack = [cells[0]];
  cells[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbours = [];
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (insideMaze(maze, nx, ny) && !cells[cellIndex(maze, nx, ny)].visited) {
        neighbours.push({ dir, cell: cells[cellIndex(maze, nx, ny)] });
      }
    }
    if (neighbours.length === 0) {
      stack.pop();
      continue;
    }
    const chosen = neighbours[Math.floor(random() * neighbours.length)];
    current.walls[chosen.dir.wall] = false;
    chosen.cell.walls[chosen.dir.opposite] = false;
    chosen.cell.visited = true;
    stack.push(chosen.cell);
  }
  knockThroughLoops(maze, loopChance, random);
  for (const cell of cells) delete cell.visited;
  return maze;
}

function knockThroughLoops(maze, loopChance, random) {
  for (const cell of maze.cells) {
    for (const dir of DIRECTIONS) {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (!insideMaze(maze, nx, ny) || !cell.walls[dir.wall]) continue;
      if (random() < loopChance) {
        cell.walls[dir.wall] = false;
        maze.cells[cellIndex(maze, nx, ny)].walls[dir.opposite] = false;
      }
    }
  }
}

export function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const result = [];
  for (const dir of DIRECTIONS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (insideMaze(maze, nx, ny)) result.push({ x: nx, y: ny });
  }
  return result;
}

export function deadEndCells(maze) {
  return maze.cells.filter((cell) => {
    const standing = [cell.walls.n, cell.walls.e, cell.walls.s, cell.walls.w].filter(Boolean).length;
    return standing === 3;
  });
}

// Lay out one run: start bottom-left, exit at the farthest reachable cell,
// the brass key in a distant dead end (so the route bends), embers spread
// through other dead ends and far corners, wardens on far patrol posts.
export function layOutRun(maze, plan, seed) {
  const random = makeSeededRandom(seed ^ 0x5f3759df);
  const start = { x: 0, y: maze.rows - 1 };
  const fromStart = distancesFrom(maze, start.x, start.y);

  let exit = start;
  let exitDistance = -1;
  for (const cell of maze.cells) {
    const d = fromStart[cellIndex(maze, cell.x, cell.y)];
    if (d > exitDistance) { exitDistance = d; exit = { x: cell.x, y: cell.y }; }
  }

  const taken = new Set([cellIndex(maze, start.x, start.y), cellIndex(maze, exit.x, exit.y)]);
  const deadEnds = shuffleInPlace(random, deadEndCells(maze).slice())
    .filter((cell) => !taken.has(cellIndex(maze, cell.x, cell.y)))
    .sort((a, b) => fromStart[cellIndex(maze, b.x, b.y)] - fromStart[cellIndex(maze, a.x, a.y)]);

  // Key: a far dead end, but not so far that the walk is the whole level.
  const keyPool = deadEnds.filter((cell) => {
    const d = fromStart[cellIndex(maze, cell.x, cell.y)];
    return d > exitDistance * 0.35 && d < exitDistance * 0.95;
  });
  const keyCell = (keyPool[0] || deadEnds[0] || maze.cells[maze.cells.length - 1]);
  const key = { x: keyCell.x, y: keyCell.y };
  taken.add(cellIndex(maze, key.x, key.y));

  const embers = [];
  for (const cell of deadEnds) {
    if (embers.length >= plan.embers) break;
    const idx = cellIndex(maze, cell.x, cell.y);
    if (taken.has(idx)) continue;
    taken.add(idx);
    embers.push({ x: cell.x, y: cell.y, taken: false });
  }
  const farCells = shuffleInPlace(random, maze.cells.slice())
    .filter((cell) => fromStart[cellIndex(maze, cell.x, cell.y)] > exitDistance * 0.3)
    .sort((a, b) => fromStart[cellIndex(maze, b.x, b.y)] - fromStart[cellIndex(maze, a.x, a.y)]);
  for (const cell of farCells) {
    if (embers.length >= plan.embers) break;
    const idx = cellIndex(maze, cell.x, cell.y);
    if (taken.has(idx)) continue;
    taken.add(idx);
    embers.push({ x: cell.x, y: cell.y, taken: false });
  }

  const wardenPosts = [];
  for (const cell of farCells) {
    if (wardenPosts.length >= plan.wardens) break;
    const idx = cellIndex(maze, cell.x, cell.y);
    if (taken.has(idx)) continue;
    const tooClose = wardenPosts.some((post) => Math.abs(post.x - cell.x) + Math.abs(post.y - cell.y) < 7);
    if (tooClose) continue;
    taken.add(idx);
    wardenPosts.push({ x: cell.x, y: cell.y });
  }

  return { start, exit, exitDistance, key, embers, wardenPosts };
}
