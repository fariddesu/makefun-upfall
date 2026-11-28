// UPFALL ISLES: bootstrap, input, interaction and the frame loop.
// Two mirrored islands, one player, and a gravity direction that can be bent.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, HOTBAR, AIR, WATER } from './blocks.js';
import { World } from './world.js';
import { WorldMesh } from './mesh.js';
import { Player } from './player.js';
import { Scenery } from './scenery.js';
import { Shards } from './shards.js';
import { Particles } from './particles.js';
import { SoundKit } from './audio.js';
import { Hud } from './hud.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf0a47f, 88, 260);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.08, 650);
camera.rotation.order = 'YXZ';

const hemi = new THREE.HemisphereLight(0xffd8b4, 0xff9d7d, 2.0);
scene.add(hemi);
scene.add(new THREE.AmbientLight(0xffd1a4, 0.32));

const sunLight = new THREE.DirectionalLight(0xffc58f, 2.65);
sunLight.position.set(-12, 78, -34);
sunLight.target.position.set(32, 34, 32);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -58;
sunLight.shadow.camera.right = 58;
sunLight.shadow.camera.top = 58;
sunLight.shadow.camera.bottom = -58;
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 190;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.035;
scene.add(sunLight, sunLight.target);

const fillLight = new THREE.DirectionalLight(0x8fb2ff, 0.62);
fillLight.position.set(60, 24, 70);
scene.add(fillLight);

const world = new World(1407);
const mesh = new WorldMesh(world, scene);
const scenery = new Scenery(scene);
scenery.addFlowers(world);
const player = new Player(world, camera);
const particles = new Particles(scene);
const sound = new SoundKit();

const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012)),
  new THREE.LineBasicMaterial({
    color: 0xffe8ae,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  }),
);
highlight.visible = false;
scene.add(highlight);

const state = {
  mode: 'title',
  selected: 0,
  elapsed: 0,
  playTime: 0,
  locked: false,
  flipCooldown: 0,
  mouseDown: -1,
  lastAction: 0,
  titleAngle: 0.6,
  finished: false,
};

const hud = new Hud({
  blocks: HOTBAR,
  atlasCanvas: mesh.atlas.canvas,
  onStart: startGame,
  onResume: resumeGame,
  onRestart: restartGame,
  onSelect: selectSlot,
});

const shards = new Shards(scene, world, onShardCollected);
hud.setGravity(1);
hud.setShards(0, shards.total);
hud.setTimer(0);

const _direction = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _center = new THREE.Vector3();

const keys = new Set();

/* ---------------- scene / state helpers ---------------- */

function updateTitleCamera(dt) {
  state.titleAngle += dt * 0.045;
  const angle = state.titleAngle;
  camera.fov = 55;
  camera.updateProjectionMatrix();
  camera.position.set(
    32 + Math.cos(angle) * 79,
    35 + Math.sin(angle * 0.7) * 8,
    32 + Math.sin(angle) * 79,
  );
  camera.lookAt(32, 36.5, 32);
}

function startGame() {
  sound.init();
  sound.resume();
  state.mode = 'playing';
  state.playTime = 0;
  state.flipCooldown = 0;
  state.finished = false;
  player.reset();
  shards.reset();
  hud.showPlaying();
  hud.setGravity(1);
  hud.setShards(0, shards.total);
  hud.setTimer(0);
  hud.showToast('Gather 10 Sunshards · F flips gravity on solid ground', 3200);
  requestPointerLock();
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  state.mode = 'playing';
  hud.hidePause();
  requestPointerLock();
}

function pauseGame() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  hud.showPause();
  if (document.pointerLockElement) document.exitPointerLock();
}

function restartGame() {
  sound.init();
  sound.resume();
  particles.clear();
  state.mode = 'playing';
  state.playTime = 0;
  state.flipCooldown = 0;
  state.finished = false;
  state.mouseDown = -1;
  player.reset();
  shards.reset();
  hud.showPlaying();
  hud.setGravity(1);
  hud.setShards(0, shards.total);
  hud.setTimer(0);
  hud.showToast('A fresh sky · 10 Sunshards await', 2000);
  requestPointerLock();
}

function requestPointerLock() {
  if (document.pointerLockElement === canvas) {
    state.locked = true;
    return;
  }
  try {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {
    // Pointer lock can be refused for a moment after Esc; the pause menu
    // remains, so the player can simply click Resume.
  }
}

function winGame() {
  if (state.mode !== 'playing') return;
  state.mode = 'won';
  state.finished = true;
  if (document.pointerLockElement) document.exitPointerLock();
  hud.showResult(true, {
    shards: shards.collected,
    total: shards.total,
    time: state.playTime,
  });
  sound.win();
}

function loseGame() {
  if (state.mode !== 'playing') return;
  state.mode = 'lost';
  state.finished = true;
  if (document.pointerLockElement) document.exitPointerLock();
  hud.showResult(false, {
    shards: shards.collected,
    total: shards.total,
    time: state.playTime,
  });
  sound.fail();
}

function onShardCollected(count, total, position) {
  hud.setShards(count, total);
  particles.spawnSparkle(position, 0xffdc8a);
  sound.shard();
  if (count >= total) {
    hud.showToast('Every Sunshard found — the isles are alight!', 2600);
    setTimeout(winGame, 650);
  } else {
    hud.showToast(`Sunshard ${count} / ${total}`, 1400);
  }
}

function selectSlot(index) {
  state.selected = ((index % HOTBAR.length) + HOTBAR.length) % HOTBAR.length;
  hud.setSelected(state.selected);
  if (state.mode === 'playing') hud.showToast(BLOCKS[HOTBAR[state.selected]].name, 850);
}

/* ---------------- interaction ---------------- */

function currentHit() {
  player.eyePosition(_eye);
  camera.getWorldDirection(_direction);
  return world.raycast(_eye, _direction, 6.2);
}

function updateTarget() {
  const hit = currentHit();
  if (!hit) {
    highlight.visible = false;
    hud.setTarget(null);
    return null;
  }
  highlight.visible = true;
  highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  hud.setTarget(BLOCKS[hit.block]?.name ?? null);
  return hit;
}

function performAction(button) {
  if (state.mode !== 'playing') return;
  const hit = currentHit();
  if (!hit) return;

  if (button === 0) {
    const block = world.get(hit.x, hit.y, hit.z);
    const info = BLOCKS[block];
    world.set(hit.x, hit.y, hit.z, AIR);
    mesh.rebuildAround(hit.x, hit.z);
    _center.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    particles.spawnBreak(_center, info?.swatch ?? '#d8b98a');
    sound.breakBlock();
    if (block === WATER) return;
  } else if (button === 2) {
    const tx = hit.x + hit.nx;
    const ty = hit.y + hit.ny;
    const tz = hit.z + hit.nz;
    if (!world.inBounds(tx, ty, tz)) return;
    if (player.overlapsBlock(tx, ty, tz)) return;
    const chosen = HOTBAR[state.selected];
    world.set(tx, ty, tz, chosen);
    mesh.rebuildAround(tx, tz);
    _center.set(tx + 0.5, ty + 0.5, tz + 0.5);
    particles.spawnPlace(_center, BLOCKS[chosen].swatch);
    sound.placeBlock();
    player.kickPlace();
  }
  state.lastAction = state.elapsed;
}

function flipGravity(force = false) {
  if (state.mode !== 'playing') return;
  if (state.flipCooldown > 0 || player.rolling) return;
  if (!player.onGround && !force) {
    hud.showToast('Find solid ground before you flip', 1300);
    return;
  }
  if (player.flip(state.elapsed)) {
    hud.setGravity(player.gravity);
    sound.flip();
    state.flipCooldown = 1.3;
    player.eyePosition(_eye);
    particles.spawnSparkle(_eye, 0xffd18a);
    hud.showToast(
      player.flipped
        ? 'Gravity flips — you are falling UP into the inverted isle'
        : 'Gravity flips — the sunset isle is falling back into reach',
      2300,
    );
  }
}

/* ---------------- input ---------------- */

window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape') {
    if (state.mode === 'playing') pauseGame();
    return;
  }
  if (state.mode !== 'playing') return;

  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(event.code)) event.preventDefault();
  keys.add(event.code);

  if (event.code === 'Space' && !event.repeat) {
    player.queueJump();
    if (player.onGround) sound.jump();
  }
  if (event.code === 'KeyF' && !event.repeat) flipGravity();
  if (event.code.startsWith('Digit')) {
    const digit = Number(event.code.slice(5));
    if (digit >= 1 && digit <= HOTBAR.length) selectSlot(digit - 1);
  }
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  state.mouseDown = -1;
});

document.addEventListener('mousemove', (event) => {
  if (state.mode === 'playing' && state.locked) player.look(event.movementX, event.movementY);
});

canvas.addEventListener('mousedown', (event) => {
  if (state.mode !== 'playing') return;
  if (!state.locked) {
    requestPointerLock();
    return;
  }
  if (event.button === 0 || event.button === 2) {
    state.mouseDown = event.button;
    performAction(event.button);
  }
});

window.addEventListener('mouseup', (event) => {
  if (event.button === state.mouseDown) state.mouseDown = -1;
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

canvas.addEventListener('click', () => {
  if (state.mode === 'playing' && !state.locked) requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  state.locked = document.pointerLockElement === canvas;
  if (!state.locked && state.mode === 'playing') pauseGame();
});

document.addEventListener('pointerlockerror', () => {
  state.locked = false;
  if (state.mode === 'playing') pauseGame();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'playing') pauseGame();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ---------------- frame loop ---------------- */

let lastTime = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  state.elapsed += dt;

  if (state.mode === 'title') {
    updateTitleCamera(dt);
  } else if (state.mode === 'playing') {
    state.playTime += dt;
    state.flipCooldown = Math.max(0, state.flipCooldown - dt);

    const forward = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const right = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    player.setMove(forward, right);
    player.update(dt, state.elapsed);

    if (player.justLanded) sound.land();
    if (state.mouseDown !== -1 && state.elapsed - state.lastAction > 0.22) {
      performAction(state.mouseDown);
    }

    shards.update(dt, state.elapsed, player);
    updateTarget();
    hud.setTimer(state.playTime);

    if (player.outOfWorld()) loseGame();
  } else {
    player.updateCamera();
  }

  if (highlight.visible) {
    const pulse = 1 + Math.sin(state.elapsed * 5) * 0.012;
    highlight.scale.setScalar(pulse);
  }

  scenery.update(dt, state.elapsed);
  particles.update(dt, player.gravity);
  mesh.update(state.elapsed);
  renderer.render(scene, camera);
}

requestAnimationFrame(frame);

/* ---------------- debug hooks for local testing ---------------- */

window.__upfall = {
  ready: true,
  getState() {
    return {
      mode: state.mode,
      selected: state.selected,
      shards: shards.collected,
      remaining: shards.remaining,
      timer: state.playTime,
      locked: state.locked,
      player: {
        x: player.pos.x,
        y: player.pos.y,
        z: player.pos.z,
        gravity: player.gravity,
        onGround: player.onGround,
        rolling: player.rolling,
        roll: player.roll,
        yaw: player.yaw,
        pitch: player.pitch,
      },
    };
  },
  start: startGame,
  standOn(x, z, gravity = 1) {
    let surface;
    if (gravity > 0) {
      const top = world.lowerTop(Math.floor(x), Math.floor(z));
      if (top === null) return false;
      surface = top + 1;
    } else {
      const bottom = world.upperBottom(Math.floor(x), Math.floor(z));
      if (bottom === null) return false;
      surface = bottom;
    }
    player.pos.set(x, surface + gravity * 0.87, z);
    player.vel.set(0, 0, 0);
    player.gravity = gravity;
    player.rolling = false;
    player.roll = gravity > 0 ? 0 : Math.PI;
    player.onGround = true;
    player.updateCamera();
    hud.setGravity(gravity);
    return true;
  },
  look(yaw, pitch) {
    player.yaw = yaw;
    player.pitch = pitch;
    player.updateCamera();
  },
  lookAt(x, y, z) {
    player.eyePosition(_eye);
    const dx = x - _eye.x;
    const dy = y - _eye.y;
    const dz = z - _eye.z;
    const flat = Math.hypot(dx, dz);
    player.yaw = Math.atan2(-dx, -dz);
    player.pitch = Math.atan2(dy, flat);
    player.updateCamera();
  },
  teleport(x, y, z) {
    player.pos.set(x, y, z);
    player.vel.set(0, 0, 0);
    player.updateCamera();
  },
  flip(force = true) {
    flipGravity(force);
  },
  hit() {
    return currentHit();
  },
  breakAhead() {
    performAction(0);
  },
  placeAhead() {
    performAction(2);
  },
  select(index) {
    selectSlot(index);
  },
  setBlock(x, y, z, id) {
    world.set(x, y, z, id);
    mesh.rebuildAround(x, z);
  },
  getBlock(x, y, z) {
    return world.get(x, y, z);
  },
  surface(x, z) {
    return {
      lower: world.lowerTop(Math.floor(x), Math.floor(z)),
      upper: world.upperBottom(Math.floor(x), Math.floor(z)),
    };
  },
  shardSpots: world.shardSpots,
  worldHeights: world.heights,
  pause: pauseGame,
  resume: resumeGame,
  renderer,
  scene,
  camera,
  player,
  world,
  shards,
  mesh,
};
