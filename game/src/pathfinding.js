// Breadth-first routes through the maze: click-to-walk, the flare hint,
// warden patrols and chases, and the "shortest route" par all use these.

import { cellIndex, openNeighbours } from './maze-generator.js';

export function distancesFrom(maze, startX, startY) {
  const distances = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: startX, y: startY }];
  distances[cellIndex(maze, startX, startY)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const here = distances[cellIndex(maze, current.x, current.y)];
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (distances[idx] === -1) {
        distances[idx] = here + 1;
        queue.push(next);
      }
    }
  }
  return distances;
}

// Shortest cell-by-cell route from one cell to another, both ends included,
// or null when no route exists (it always does in a carved maze).
export function findRoute(maze, fromX, fromY, toX, toY) {
  const cameFrom = new Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: fromX, y: fromY }];
  cameFrom[cellIndex(maze, fromX, fromY)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current.x === toX && current.y === toY) break;
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (cameFrom[idx] === -2) {
        cameFrom[idx] = cellIndex(maze, current.x, current.y);
        queue.push(next);
      }
    }
  }
  const targetIdx = cellIndex(maze, toX, toY);
  if (cameFrom[targetIdx] === -2) return null;
  const route = [];
  let idx = targetIdx;
  while (idx !== -1) {
    route.push({ x: idx % maze.cols, y: Math.floor(idx / maze.cols) });
    idx = cameFrom[idx];
  }
  route.reverse();
  return route;
}

export function routeLength(maze, fromX, fromY, toX, toY) {
  const route = findRoute(maze, fromX, fromY, toX, toY);
  return route ? route.length - 1 : -1;
}
