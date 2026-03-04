// Seeded PRNG (mulberry32)
function seededRandom(seed) {
  let s = seed | 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate maze using recursive backtracker (DFS)
// Returns a 2D grid where each cell has { north, south, east, west } walls (true = wall exists)
export function generateMaze(width, height, seed) {
  const rand = seededRandom(seed);

  // Initialize grid - all walls up
  const grid = [];
  for (let y = 0; y < height; y++) {
    grid[y] = [];
    for (let x = 0; x < width; x++) {
      grid[y][x] = { north: true, south: true, east: true, west: true, visited: false };
    }
  }

  // Directions: [dx, dy, wallToRemove, oppositeWall]
  const directions = [
    [0, -1, 'north', 'south'],
    [0, 1, 'south', 'north'],
    [1, 0, 'east', 'west'],
    [-1, 0, 'west', 'east'],
  ];

  // Iterative DFS with explicit stack (avoids call stack overflow for large mazes)
  const stack = [];
  const startX = 0;
  const startY = 0;
  grid[startY][startX].visited = true;
  stack.push([startX, startY]);

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];

    // Find unvisited neighbors
    const neighbors = [];
    for (const [dx, dy, wall, opposite] of directions) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height && !grid[ny][nx].visited) {
        neighbors.push([nx, ny, wall, opposite]);
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      // Pick random unvisited neighbor
      const idx = Math.floor(rand() * neighbors.length);
      const [nx, ny, wall, opposite] = neighbors[idx];

      // Remove walls between current and chosen
      grid[cy][cx][wall] = false;
      grid[ny][nx][opposite] = false;

      grid[ny][nx].visited = true;
      stack.push([nx, ny]);
    }
  }

  // Clean up visited flags
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      delete grid[y][x].visited;
    }
  }

  return grid;
}

// Convert maze grid to a list of wall segments for collision/rendering
// Each wall segment: { x1, z1, x2, z2 } in world coordinates
export function mazeToWalls(grid, cellSize) {
  const walls = [];
  const height = grid.length;
  const width = grid[0].length;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = grid[y][x];
      const wx = x * cellSize;
      const wz = y * cellSize;

      // North wall
      if (cell.north) {
        walls.push({ x1: wx, z1: wz, x2: wx + cellSize, z2: wz });
      }
      // West wall
      if (cell.west) {
        walls.push({ x1: wx, z1: wz, x2: wx, z2: wz + cellSize });
      }
      // South wall (only for bottom row)
      if (y === height - 1 && cell.south) {
        walls.push({ x1: wx, z1: wz + cellSize, x2: wx + cellSize, z2: wz + cellSize });
      }
      // East wall (only for right column)
      if (x === width - 1 && cell.east) {
        walls.push({ x1: wx + cellSize, z1: wz, x2: wx + cellSize, z2: wz + cellSize });
      }
    }
  }

  return walls;
}
