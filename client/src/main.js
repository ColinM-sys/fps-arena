import * as THREE from 'three';
import { generateMaze, buildMazeMesh, CELL_SIZE } from './maze.js';
import { Player } from './player.js';
import { Weapon } from './weapon.js';
import { HUD } from './hud.js';
import { Opponent } from './opponent.js';
import { Network } from './network.js';
import { TouchControls, isMobile } from './touch.js';

const mobile = isMobile();

// ---- Three.js setup ----
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = !mobile; // skip shadows on mobile for performance
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111122);
scene.fog = new THREE.Fog(0x111122, mobile ? 15 : 14, mobile ? 60 : 50);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
scene.add(camera);

const ambient = new THREE.AmbientLight(0x667799, mobile ? 1.2 : 0.9);
scene.add(ambient);

const playerLight = new THREE.PointLight(0xffeedd, mobile ? 1.5 : 1.2, mobile ? 25 : 20);
playerLight.position.set(0, 2.5, 0);
scene.add(playerLight);

const staticLights = [];

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- Game state ----
let player = null;
let weapon = null;
let hud = null;
let opponent = null;
let network = null;
let mazeGroup = null;
let touchControls = null;
let gameState = 'menu'; // menu, waiting, countdown, playing, ended, solo
let myHealth = 100;
let countdownValue = 3;
let countdownTimer = null;
let myPlayerId = null;

// Solo mode state
let soloMode = false;
let soloMazeSeed = null;

// DOM elements
const menuOverlay = document.getElementById('menu-overlay');
const findMatchBtn = document.getElementById('find-match-btn');
const soloBtn = document.getElementById('solo-btn');
const statusOverlay = document.getElementById('status-overlay');
const statusText = document.getElementById('status-text');
const statusSub = document.getElementById('status-sub');
const rematchBtn = document.getElementById('rematch-btn');

// Update controls hint for mobile
if (mobile) {
  const hint = document.querySelector('.controls-hint');
  if (hint) {
    hint.innerHTML = '<span>Left stick</span> Move &nbsp;&nbsp;<span>Right side</span> Look &nbsp;&nbsp;<span>FIRE</span> Shoot';
  }
}

// ---- Menu ----
findMatchBtn.addEventListener('click', () => {
  findMatchBtn.disabled = true;
  findMatchBtn.textContent = 'CONNECTING...';
  soloBtn.disabled = true;
  soloMode = false;
  startConnection();
});

soloBtn.addEventListener('click', () => {
  soloMode = true;
  startSoloMode();
});

rematchBtn.addEventListener('click', () => {
  if (soloMode) {
    startSoloMode();
    return;
  }
  if (network) {
    network.rematch();
    rematchBtn.textContent = 'WAITING...';
    rematchBtn.disabled = true;
  }
});

// ---- Solo Mode ----
function startSoloMode() {
  cleanupGame();
  menuOverlay.style.display = 'none';
  soloMazeSeed = Math.floor(Math.random() * 2147483647);
  myPlayerId = 0;
  myHealth = 100;
  gameState = 'solo';

  const mazeW = 12;
  const mazeH = 12;

  const grid = generateMaze(mazeW, mazeH, soloMazeSeed);
  const { group, wallBoxes } = buildMazeMesh(grid);
  mazeGroup = group;
  scene.add(mazeGroup);

  addMazeLights(mazeW, mazeH);

  const spawnX = 1 * CELL_SIZE + CELL_SIZE / 2;
  const spawnZ = 1 * CELL_SIZE + CELL_SIZE / 2;

  player = new Player(camera, mobile);
  player.setWallBoxes(wallBoxes);
  player.setPosition(spawnX, spawnZ);

  weapon = new Weapon(camera, scene, mobile);
  weapon.onShoot = () => {}; // no network in solo

  hud = new HUD();
  hud.setHealth(100);

  if (mobile) {
    touchControls = new TouchControls(() => {
      if (gameState === 'solo' || gameState === 'playing') {
        weapon.fire();
      }
    });
    touchControls.enable();
  }

  // Immediately start - no countdown in solo
  player.requestPointerLock();
  showStatus('EXPLORE THE MAZE', 'Waiting for an opponent to join...', false);
  setTimeout(() => hideStatus(), 2000);
}

// ---- Multiplayer ----
async function startConnection() {
  network = new Network();

  const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const wsUrl = `${wsProtocol}://${window.location.host}`;
  try {
    await network.connect(wsUrl);
  } catch (e) {
    findMatchBtn.disabled = false;
    findMatchBtn.textContent = 'FIND MATCH';
    soloBtn.disabled = false;
    alert('Could not connect to server. Make sure the server is running on port 3000.');
    return;
  }

  network.on('waiting', () => {
    // Instead of just waiting, start solo mode while waiting
    soloMode = true;
    startSoloMode();
    showStatus('EXPLORING SOLO', 'Waiting for opponent to join...', false);
    setTimeout(() => hideStatus(), 2500);
  });

  network.on('start', (msg) => {
    soloMode = false;
    setupGame(msg);
  });

  network.on('go', () => {
    gameState = 'playing';
    hideStatus();
    network.startPositionUpdates(() => player.getState());
    if (player) {
      // If already locked (from solo transition), just make sure player knows
      if (document.pointerLockElement === document.body) {
        player.locked = true;
      } else if (!mobile) {
        // Can't request pointer lock from non-user-gesture, show prompt
        showStatus('CLICK TO PLAY', '', false);
      }
    }
  });

  network.on('opponent_position', (msg) => {
    if (opponent) {
      opponent.setPosition(msg.x, msg.y, msg.z, msg.rotY);
    }
  });

  network.on('hit', () => {
    if (hud) {
      hud.showHitMarker();
      hud.addKillMessage('HIT!');
    }
    if (opponent) {
      opponent.showHit();
    }
  });

  network.on('damaged', (msg) => {
    myHealth = msg.health;
    if (hud) {
      hud.setHealth(myHealth);
      hud.showDamage();
    }
  });

  network.on('kill', (msg) => {
    gameState = 'ended';
    network.stopPositionUpdates();
    if (!mobile) document.exitPointerLock();

    const isWinner = msg.winner === myPlayerId;

    if (isWinner) {
      showStatus('VICTORY', 'You eliminated your opponent!', true);
      hud?.addKillMessage('YOU WIN!');
    } else {
      showStatus('DEFEATED', 'You were eliminated.', true);
      hud?.addKillMessage('YOU DIED');
    }
  });

  network.on('rematch_vote', () => {
    statusSub.textContent = 'Opponent wants a rematch!';
  });

  network.on('opponent_left', () => {
    gameState = 'ended';
    network.stopPositionUpdates();
    if (!mobile) document.exitPointerLock();
    showStatus('OPPONENT LEFT', 'Your opponent disconnected.', false);
    setTimeout(() => {
      resetToMenu();
    }, 3000);
  });

  network.on('disconnected', () => {
    if (gameState !== 'menu') {
      resetToMenu();
    }
  });

  network.join();
}

function setupGame(msg) {
  cleanupGame();
  menuOverlay.style.display = 'none';

  myPlayerId = msg.playerId;
  myHealth = 100;
  gameState = 'countdown';

  const grid = generateMaze(msg.mazeWidth, msg.mazeHeight, msg.seed);
  const { group, wallBoxes } = buildMazeMesh(grid);
  mazeGroup = group;
  scene.add(mazeGroup);

  addMazeLights(msg.mazeWidth, msg.mazeHeight);

  player = new Player(camera, mobile);
  player.setWallBoxes(wallBoxes);
  player.setPosition(msg.spawnX, msg.spawnZ);

  weapon = new Weapon(camera, scene, mobile);
  weapon.onShoot = (origin, direction) => {
    if (gameState === 'playing') {
      network.shoot(origin, direction);
    }
  };

  hud = new HUD();
  hud.setHealth(100);

  opponent = new Opponent(scene);

  if (mobile) {
    touchControls = new TouchControls(() => {
      if (gameState === 'playing') {
        weapon.fire();
      }
    });
    touchControls.enable();
  }

  countdownValue = 3;
  showStatus(countdownValue.toString(), 'Opponent found! Get ready!', false);
  countdownTimer = setInterval(() => {
    countdownValue--;
    if (countdownValue > 0) {
      statusText.textContent = countdownValue.toString();
    } else {
      statusText.textContent = 'GO!';
      clearInterval(countdownTimer);
    }
  }, 1000);
}

function addMazeLights(mazeW, mazeH) {
  for (const l of staticLights) scene.remove(l);
  staticLights.length = 0;

  const spacing = 4;
  for (let gz = 1; gz < mazeH; gz += spacing) {
    for (let gx = 1; gx < mazeW; gx += spacing) {
      const light = new THREE.PointLight(0x6688aa, mobile ? 0.8 : 0.6, mobile ? 18 : 16);
      light.position.set(gx * CELL_SIZE + CELL_SIZE / 2, 2.5, gz * CELL_SIZE + CELL_SIZE / 2);
      scene.add(light);
      staticLights.push(light);
    }
  }
}

function showStatus(text, sub, showRematch) {
  statusOverlay.classList.add('active');
  statusText.textContent = text;
  statusSub.textContent = sub || '';
  rematchBtn.style.display = showRematch ? 'block' : 'none';
  rematchBtn.disabled = false;
  rematchBtn.textContent = 'REMATCH';

  if (showRematch) {
    statusOverlay.classList.add('has-pointer');
  } else {
    statusOverlay.classList.remove('has-pointer');
  }
}

function hideStatus() {
  statusOverlay.classList.remove('active');
  statusOverlay.classList.remove('has-pointer');
}

function cleanupGame() {
  if (mazeGroup) { scene.remove(mazeGroup); mazeGroup = null; }
  if (player) { player.destroy(); player = null; }
  if (weapon) { weapon.destroy(); weapon = null; }
  if (hud) { hud.destroy(); hud = null; }
  if (opponent) { opponent.destroy(); opponent = null; }
  if (touchControls) { touchControls.destroy(); touchControls = null; }
  if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
  for (const l of staticLights) scene.remove(l);
  staticLights.length = 0;
  hideStatus();
}

function resetToMenu() {
  cleanupGame();
  if (network) { network.disconnect(); network = null; }
  gameState = 'menu';
  soloMode = false;
  menuOverlay.style.display = 'flex';
  findMatchBtn.disabled = false;
  findMatchBtn.textContent = 'FIND MATCH';
  soloBtn.disabled = false;
  hideStatus();
}

// ---- Click to lock pointer on desktop ----
if (!mobile) {
  document.addEventListener('click', () => {
    if (player && (gameState === 'playing' || gameState === 'solo' || gameState === 'countdown') && !document.pointerLockElement) {
      document.body.requestPointerLock();
    }
  });

  // Hide "click to play" once pointer lock activates
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === document.body && gameState === 'playing') {
      hideStatus();
    }
  });
}

// ---- Game loop ----
let lastTime = performance.now();

function gameLoop() {
  requestAnimationFrame(gameLoop);

  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  // Feed touch input to player
  if (touchControls && player && touchControls.active) {
    player.touchMoveX = touchControls.moveX;
    player.touchMoveY = touchControls.moveY;
    const look = touchControls.consumeLook();
    player.applyTouchLook(look.dx, look.dy);
  }

  if (player && (gameState === 'playing' || gameState === 'countdown' || gameState === 'solo')) {
    if (gameState !== 'countdown') {
      player.update(dt);
    }
    playerLight.position.copy(camera.position);
  }

  if (weapon) weapon.update(dt);
  if (opponent) opponent.update(dt);

  renderer.render(scene, camera);
}

gameLoop();
