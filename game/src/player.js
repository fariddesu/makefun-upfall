// First-person voxel body that works upside down. The body is stored at its
// center and the collision box is symmetric, so flipping gravity never shoves
// the player into the ground. The camera rolls 180 degrees while they fall up.

import * as THREE from '../vendor/three.module.min.js';

const HALF_WIDTH = 0.3;
const HALF_HEIGHT = 0.86;
const EYE_FROM_CENTER = 0.72;
const WALK_SPEED = 5.4;
const ACCEL = 34;
const AIR_ACCEL = 13;
const GRAVITY = 27;
const JUMP_SPEED = 9.1;
const ROLL_TIME = 1.05;
const STEP_HEIGHT = 1.02;
const MAX_FALL = 34;

const _vec = new THREE.Vector3();
const _probe = new THREE.Vector3();

export class Player {
  constructor(world, camera) {
    this.world = world;
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.gravity = 1; // +1 falls toward -y, -1 falls toward +y
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.rollFrom = 0;
    this.rollTo = 0;
    this.rollStarted = 0;
    this.rolling = false;
    this.onGround = false;
    this.justLanded = false;
    this.coyote = 0;
    this.bobPhase = 0;
    this.bob = 0;
    this.placeKick = 0;
    this.move = { forward: 0, right: 0 };
    this.jumpQueued = 0;
    this.spawn = { x: 9.5, z: 32.5 };
    this.spawnY = 40;
    this.reset();
  }

  reset() {
    const top = this.world.lowerTop(Math.floor(this.spawn.x), Math.floor(this.spawn.z));
    const surface = top === null ? 22 : top + 1;
    this.pos.set(this.spawn.x, surface + HALF_HEIGHT + 0.02, this.spawn.z);
    this.vel.set(0, 0, 0);
    this.gravity = 1;
    this.yaw = -Math.PI / 2;
    this.pitch = 0.3;
    this.roll = 0;
    this.rollFrom = 0;
    this.rollTo = 0;
    this.rolling = false;
    this.onGround = true;
    this.coyote = 0.12;
    this.move.forward = 0;
    this.move.right = 0;
    this.jumpQueued = 0;
    this.placeKick = 0;
    this.updateCamera(0);
  }

  get flipped() {
    return this.gravity < 0;
  }

  look(dx, dy) {
    const sign = this.flipped ? -1 : 1;
    const sensitivity = 0.0022;
    this.yaw -= dx * sensitivity * sign;
    this.pitch -= dy * sensitivity * sign;
    this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch));
  }

  setMove(forward, right) {
    this.move.forward = forward;
    this.move.right = right;
  }

  queueJump() {
    this.jumpQueued = 0.14;
  }

  kickPlace() {
    this.placeKick = 0.055;
  }

  flip(elapsed) {
    if (this.rolling) return false;
    this.gravity *= -1;
    this.vel.y = 0;
    this.rollFrom = this.roll;
    this.rollTo = this.roll + Math.PI;
    this.rollStarted = elapsed;
    this.rolling = true;
    this.onGround = false;
    this.coyote = 0;
    this.bob = 0;
    return true;
  }

  collidesAt(x, y, z) {
    const minX = Math.floor(x - HALF_WIDTH + 0.0001);
    const maxX = Math.floor(x + HALF_WIDTH - 0.0001);
    const minY = Math.floor(y - HALF_HEIGHT + 0.0001);
    const maxY = Math.floor(y + HALF_HEIGHT - 0.0001);
    const minZ = Math.floor(z - HALF_WIDTH + 0.0001);
    const maxZ = Math.floor(z + HALF_WIDTH - 0.0001);

    for (let by = minY; by <= maxY; by += 1) {
      for (let bz = minZ; bz <= maxZ; bz += 1) {
        for (let bx = minX; bx <= maxX; bx += 1) {
          if (this.world.isSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  isSupported() {
    _probe.set(this.pos.x, this.pos.y - this.gravity * 0.06, this.pos.z);
    return this.collidesAt(_probe.x, _probe.y, _probe.z);
  }

  tryHorizontal(dx, dz) {
    if (dx !== 0) {
      const nx = this.pos.x + dx;
      if (!this.collidesAt(nx, this.pos.y, this.pos.z)) {
        this.pos.x = nx;
      } else if (this.tryStep(nx, this.pos.z)) {
        this.pos.x = nx;
      } else {
        this.vel.x = 0;
      }
    }
    if (dz !== 0) {
      const nz = this.pos.z + dz;
      if (!this.collidesAt(this.pos.x, this.pos.y, nz)) {
        this.pos.z = nz;
      } else if (this.tryStep(this.pos.x, nz)) {
        this.pos.z = nz;
      } else {
        this.vel.z = 0;
      }
    }
  }

  tryStep(x, z) {
    // A single-block ledge is a step, not a wall: nudge the center along the
    // body's up axis and retry the same horizontal move.
    const lifted = this.pos.y + this.gravity * STEP_HEIGHT;
    if (this.collidesAt(x, lifted, z)) return false;
    if (this.collidesAt(this.pos.x, lifted, this.pos.z)) return false;
    this.pos.y = lifted;
    return true;
  }

  update(dt, elapsed) {
    const wasGrounded = this.onGround;
    this.justLanded = false;

    if (this.rolling) {
      const t = Math.min(1, (elapsed - this.rollStarted) / ROLL_TIME);
      const eased = t * t * (3 - 2 * t);
      this.roll = this.rollFrom + (this.rollTo - this.rollFrom) * eased;
      if (t >= 1) {
        this.rolling = false;
        this.roll = this.rollTo % (Math.PI * 2);
        this.rollFrom = this.roll;
        this.rollTo = this.roll;
      }
    }

    const bodyUp = this.gravity;
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw) * bodyUp;
    const rightZ = -Math.sin(this.yaw) * bodyUp;

    _vec.set(
      forwardX * this.move.forward + rightX * this.move.right,
      0,
      forwardZ * this.move.forward + rightZ * this.move.right,
    );
    if (_vec.lengthSq() > 0) _vec.normalize().multiplyScalar(WALK_SPEED);

    const accel = this.onGround ? ACCEL : AIR_ACCEL;
    this.vel.x += (_vec.x - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (_vec.z - this.vel.z) * Math.min(1, accel * dt);
    if (_vec.lengthSq() === 0 && this.onGround) {
      this.vel.x *= Math.max(0, 1 - 14 * dt);
      this.vel.z *= Math.max(0, 1 - 14 * dt);
    }

    if (this.onGround) this.coyote = 0.12;
    else this.coyote = Math.max(0, this.coyote - dt);

    this.jumpQueued = Math.max(0, this.jumpQueued - dt);
    if (this.jumpQueued > 0 && (this.onGround || this.coyote > 0)) {
      this.vel.y = this.gravity * JUMP_SPEED;
      this.onGround = false;
      this.coyote = 0;
      this.jumpQueued = 0;
    }

    this.vel.y -= this.gravity * GRAVITY * dt;
    this.vel.y = Math.max(-MAX_FALL, Math.min(MAX_FALL, this.vel.y));

    this.tryHorizontal(this.vel.x * dt, this.vel.z * dt);

    this.pos.y += this.vel.y * dt;
    if (this.collidesAt(this.pos.x, this.pos.y, this.pos.z)) {
      this.resolveVertical();
    }

    if (this.isSupported()) {
      this.onGround = true;
    } else if (!this.collidesAt(this.pos.x, this.pos.y, this.pos.z)) {
      this.onGround = false;
    }

    this.justLanded = !wasGrounded && this.onGround;
    this.placeKick *= Math.max(0, 1 - 12 * dt);

    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && speed > 0.4) {
      this.bobPhase += dt * speed * 2.4;
      this.bob = Math.sin(this.bobPhase) * 0.028;
    } else {
      this.bob *= Math.max(0, 1 - 8 * dt);
    }

    this.updateCamera(elapsed);
  }

  resolveVertical() {
    const minX = Math.floor(this.pos.x - HALF_WIDTH + 0.0001);
    const maxX = Math.floor(this.pos.x + HALF_WIDTH - 0.0001);
    const minY = Math.floor(this.pos.y - HALF_HEIGHT + 0.0001);
    const maxY = Math.floor(this.pos.y + HALF_HEIGHT - 0.0001);
    const minZ = Math.floor(this.pos.z - HALF_WIDTH + 0.0001);
    const maxZ = Math.floor(this.pos.z + HALF_WIDTH - 0.0001);

    if (this.vel.y > 0) {
      // Moving toward +y: the head/top face meets a block's bottom.
      let lowestBottom = Infinity;
      for (let by = minY; by <= maxY + 1; by += 1) {
        for (let bz = minZ; bz <= maxZ; bz += 1) {
          for (let bx = minX; bx <= maxX; bx += 1) {
            if (this.world.isSolid(bx, by, bz)) lowestBottom = Math.min(lowestBottom, by);
          }
        }
      }
      if (lowestBottom !== Infinity) {
        this.pos.y = lowestBottom - HALF_HEIGHT - 0.0001;
        if (this.gravity < 0) this.onGround = true;
      }
      this.vel.y = 0;
    } else if (this.vel.y < 0) {
      // Moving toward -y: the feet/bottom face meets a block's top.
      let highestTop = -Infinity;
      for (let by = minY - 1; by <= maxY; by += 1) {
        for (let bz = minZ; bz <= maxZ; bz += 1) {
          for (let bx = minX; bx <= maxX; bx += 1) {
            if (this.world.isSolid(bx, by, bz)) highestTop = Math.max(highestTop, by + 1);
          }
        }
      }
      if (highestTop !== -Infinity) {
        this.pos.y = highestTop + HALF_HEIGHT + 0.0001;
        if (this.gravity > 0) this.onGround = true;
      }
      this.vel.y = 0;
    }
  }

  updateCamera() {
    const eyeY = this.pos.y + this.gravity * (EYE_FROM_CENTER + this.bob - this.placeKick);
    this.camera.position.set(this.pos.x, eyeY, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
  }

  eyePosition(target = new THREE.Vector3()) {
    target.set(this.pos.x, this.pos.y + this.gravity * EYE_FROM_CENTER, this.pos.z);
    return target;
  }

  center(target) {
    if (target) return target.copy(this.pos);
    return this.pos;
  }

  // True when a block at (x,y,z) would overlap the player's body.
  overlapsBlock(x, y, z) {
    const p = this.pos;
    return (
      p.x + HALF_WIDTH > x && p.x - HALF_WIDTH < x + 1 &&
      p.y + HALF_HEIGHT > y && p.y - HALF_HEIGHT < y + 1 &&
      p.z + HALF_WIDTH > z && p.z - HALF_WIDTH < z + 1
    );
  }

  outOfWorld() {
    if (this.gravity > 0) return this.pos.y < 2.2;
    return this.pos.y > 70;
  }
}
