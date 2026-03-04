import * as THREE from 'three';

// Seeded PRNG (mulberry32) - must match server exactly
function seededRandom(seed) {
  let s = seed | 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CELL_SIZE = 4;
export const WALL_HEIGHT = 3;
export const WALL_THICKNESS = 0.3;

export function generateMaze(width, height, seed) {
  const rand = seededRandom(seed);

  const grid = [];
  for (let y = 0; y < height; y++) {
    grid[y] = [];
    for (let x = 0; x < width; x++) {
      grid[y][x] = { north: true, south: true, east: true, west: true, visited: false };
    }
  }

  const directions = [
    [0, -1, 'north', 'south'],
    [0, 1, 'south', 'north'],
    [1, 0, 'east', 'west'],
    [-1, 0, 'west', 'east'],
  ];

  const stack = [];
  grid[0][0].visited = true;
  stack.push([0, 0]);

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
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
      const idx = Math.floor(rand() * neighbors.length);
      const [nx, ny, wall, opposite] = neighbors[idx];
      grid[cy][cx][wall] = false;
      grid[ny][nx][opposite] = false;
      grid[ny][nx].visited = true;
      stack.push([nx, ny]);
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      delete grid[y][x].visited;
    }
  }

  return grid;
}

// Build Three.js mesh group for the maze
export function buildMazeMesh(grid) {
  const group = new THREE.Group();
  const height = grid.length;
  const width = grid[0].length;

  const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x667788, roughness: 0.8 });
  const floorMaterial = new THREE.MeshStandardMaterial({ color: 0x556677, roughness: 0.9 });
  const ceilingMaterial = new THREE.MeshStandardMaterial({ color: 0x444455, roughness: 0.9 });

  // Floor
  const floorGeo = new THREE.PlaneGeometry(width * CELL_SIZE, height * CELL_SIZE);
  const floor = new THREE.Mesh(floorGeo, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((width * CELL_SIZE) / 2, 0, (height * CELL_SIZE) / 2);
  floor.receiveShadow = true;
  group.add(floor);

  // Ceiling
  const ceilGeo = new THREE.PlaneGeometry(width * CELL_SIZE, height * CELL_SIZE);
  const ceiling = new THREE.Mesh(ceilGeo, ceilingMaterial);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set((width * CELL_SIZE) / 2, WALL_HEIGHT, (height * CELL_SIZE) / 2);
  group.add(ceiling);

  // Collect wall segments and build geometry
  const wallBoxes = []; // for collision detection

  function addWall(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.sqrt(dx * dx + dz * dz);
    const angle = Math.atan2(dz, dx);

    const geo = new THREE.BoxGeometry(length, WALL_HEIGHT, WALL_THICKNESS);
    const wall = new THREE.Mesh(geo, wallMaterial);
    wall.position.set(
      (x1 + x2) / 2,
      WALL_HEIGHT / 2,
      (z1 + z2) / 2
    );
    wall.rotation.y = -angle;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    // Store axis-aligned bounding box for collision
    wallBoxes.push(new THREE.Box3().setFromObject(wall));
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = grid[y][x];
      const wx = x * CELL_SIZE;
      const wz = y * CELL_SIZE;

      if (cell.north) {
        addWall(wx, wz, wx + CELL_SIZE, wz);
      }
      if (cell.west) {
        addWall(wx, wz, wx, wz + CELL_SIZE);
      }
      if (y === height - 1 && cell.south) {
        addWall(wx, wz + CELL_SIZE, wx + CELL_SIZE, wz + CELL_SIZE);
      }
      if (x === width - 1 && cell.east) {
        addWall(wx + CELL_SIZE, wz, wx + CELL_SIZE, wz + CELL_SIZE);
      }
    }
  }

  return { group, wallBoxes };
}
